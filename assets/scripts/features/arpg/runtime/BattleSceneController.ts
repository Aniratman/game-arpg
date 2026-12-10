import { _decorator, Color, Component, Graphics, Label, Node, UITransform, Vec3 } from 'cc';

import type { ArpgGameRuntime } from '../application/ArpgGameRuntime';
import { SkillSystem } from '../application/SkillSystem';
import { SpawnSystem } from '../application/SpawnSystem';
import type { ArpgContent, EnemyConfig, SkillConfig } from '../content/ArpgContent';
import type { ArpgEventMap } from '../domain/ArpgEventMap';
import { AttributeSet } from '../domain/combat/AttributeSet';
import { CombatWorld } from '../domain/combat/CombatWorld';
import { RoomEncounter } from '../domain/dungeon/RoomEncounter';
import { EnemyBrain } from '../domain/enemy/EnemyBrain';
import type { SkillDefinition, SkillShape } from '../domain/skill/SkillDefinition';

import { CombatViewCoordinator } from './CombatViewCoordinator';

import type { AppLifecycleService } from '@framework/app-lifecycle';
import type { CocosNodePool } from '@framework/cocos';
import type { InputService } from '@framework/input';
import { DomainError } from '@framework/kernel';
import type {
    EventBus,
    FixedStepScheduler,
    RandomStreams,
    SeededRandom,
    Disposable,
    Tickable,
} from '@framework/kernel';
import type { LocalizationService } from '@framework/localization';

const { ccclass } = _decorator;

interface EnemyRuntime {
    readonly actorId: string;
    readonly definition: EnemyConfig;
    readonly brain: EnemyBrain;
}

export interface BattleSceneServices {
    readonly appLifecycle: Pick<AppLifecycleService, 'isPaused'>;
    readonly events: EventBus<ArpgEventMap>;
    readonly input: Pick<InputService, 'getSnapshot'>;
    readonly localization: Pick<LocalizationService, 'translateRequired'>;
    readonly nodePool: CocosNodePool;
    readonly random: Pick<RandomStreams, 'fork'>;
    readonly scheduler: Pick<FixedStepScheduler, 'schedule'>;
}

export interface BattleSceneCallbacks {
    readonly onVictory: () => void;
    readonly onDefeat: () => void;
}

@ccclass('BattleSceneController')
export class BattleSceneController extends Component {
    private session: BattleSession | undefined;

    public initialize(
        services: BattleSceneServices,
        content: ArpgContent,
        runtime: ArpgGameRuntime,
        callbacks: BattleSceneCallbacks,
    ): void {
        this.session = new BattleSession(this.node, services, content, runtime, callbacks);
    }

    public dispose(): void {
        this.session?.dispose();
        this.session = undefined;
    }

    protected override onDestroy(): void {
        this.dispose();
    }
}

class BattleSession implements Tickable {
    private readonly world: CombatWorld;
    private readonly views: CombatViewCoordinator;
    private readonly encounter: RoomEncounter;
    private readonly skills: SkillSystem;
    private readonly fixedTick: Disposable;
    private readonly criticalRandom: SeededRandom;
    private readonly enemies = new Map<string, EnemyRuntime>();
    private readonly playerId = 'player';
    private playerAttackCooldown = 0;
    private enemyAttackCooldown = 0;
    private elapsed = 0;
    private cleared = false;
    private readonly introUntil: number;
    private readonly arenaHalfWidth: number;
    private readonly arenaHalfHeight: number;
    private readonly hudLabel: Label;
    private readonly messageLabel: Label;
    private movementNotified = false;

    public constructor(
        private readonly node: Node,
        private readonly services: BattleSceneServices,
        private readonly content: ArpgContent,
        private readonly runtime: ArpgGameRuntime,
        private readonly callbacks: BattleSceneCallbacks,
    ) {
        this.criticalRandom = services.random.fork('arpg-critical');
        const events = services.events;
        this.skills = new SkillSystem(events);
        this.world = new CombatWorld(events);
        this.views = new CombatViewCoordinator(services.nodePool);

        this.drawArena();
        const { hud, message } = this.createHud();
        this.hudLabel = hud;
        this.messageLabel = message;
        this.introUntil = this.content.system['system.battle-intro-seconds'];
        this.arenaHalfWidth = this.content.system['system.arena-half-width'];
        this.arenaHalfHeight = this.content.system['system.arena-half-height'];
        this.showOutcomeMessage('ui.title');
        this.spawnPlayer();
        this.encounter = this.spawnEnemies();
        this.registerSkills();
        this.fixedTick = services.scheduler.schedule(this);
    }

    public tick(deltaSeconds: number): void {
        if (this.services.appLifecycle.isPaused()) {
            return;
        }

        const dt = deltaSeconds;
        this.elapsed += dt;
        this.playerAttackCooldown = Math.max(0, this.playerAttackCooldown - dt);
        this.enemyAttackCooldown = Math.max(0, this.enemyAttackCooldown - dt);
        this.skills.advance(dt);

        this.updatePlayer(dt);
        this.updateEnemies(dt);
        this.syncViews();
        this.updateHud();
        if (this.elapsed > this.introUntil && !this.cleared) {
            this.messageLabel.node.active = false;
        }
        this.updateOutcome();
    }

    public dispose(): void {
        this.fixedTick.dispose();
        this.views.clear();
    }

    private spawnPlayer(): void {
        const weaponId = this.content.system['system.starting-weapon'];
        const weapon = this.content.weapons.get(weaponId);
        if (weapon === undefined) {
            throw new DomainError(`Missing weapon config: ${weaponId}`, 'missing-weapon-config');
        }
        const attributes = new AttributeSet({
            attack: this.content.system['system.player-base-attack'] + weapon.attack,
            defense: 0,
            maxHealth: this.content.system['system.player-max-health'],
            moveSpeed: this.content.system['system.player-move-speed'],
            criticalChance: this.content.system['system.player-critical-chance'],
            criticalMultiplier: this.content.system['system.player-critical-multiplier'],
            cooldownReduction: 0,
        });
        this.world.addActor({
            id: this.playerId,
            team: 'player',
            attributes,
            health: attributes.get('maxHealth'),
            x: 0,
            y: 0,
            radius: this.content.system['system.player-radius'],
        });
    }

    private spawnEnemies(): RoomEncounter {
        const floor = this.content.floors.get(this.content.system['system.initial-floor']);
        const room = Array.from(this.content.rooms.values()).find(
            (entry) => entry.type === 'combat',
        );
        if (floor === undefined || room === undefined) {
            throw new Error('Missing vertical slice floor or combat room');
        }

        const pool = floor.enemyPool
            .map((id) => this.content.enemies.get(id))
            .filter((enemy): enemy is EnemyConfig => enemy !== undefined)
            .map((enemy) => ({
                enemyId: enemy.id,
                weight: 1,
            }));
        const requests = new SpawnSystem(this.services.events).spawnRoom(
            'vertical-slice',
            this.services.random.fork('arpg-spawn').nextInt(1, 0x7fffffff),
            pool,
            room.enemyCountMin,
            room.enemyCountMax,
        );

        const encounter = new RoomEncounter(floor.bossId);
        requests.forEach((request, index) => {
            const actorId = this.spawnEnemy(request.enemyId, index, requests.length);
            if (actorId !== null) {
                encounter.registerEnemy(actorId);
            }
        });
        return encounter;
    }

    private spawnEnemy(enemyId: string, index: number, count: number): string | null {
        const content = this.content;
        const definition = content.enemies.get(enemyId);
        if (definition === undefined) {
            return null;
        }

        const angle = (Math.PI * 2 * index) / Math.max(1, count);
        const radius = this.content.system['system.enemy-spawn-radius'];
        const attributes = new AttributeSet({
            attack: definition.attack,
            defense: definition.defense,
            maxHealth: definition.maxHealth,
            moveSpeed: definition.speed,
            criticalChance: 0,
            criticalMultiplier: 1,
            cooldownReduction: 0,
        });
        const actorId = `enemy-${index}-${definition.id}`;
        this.world.addActor({
            id: actorId,
            team: 'enemy',
            attributes,
            health: attributes.get('maxHealth'),
            x: Math.cos(angle) * radius,
            y: Math.sin(angle) * radius,
            radius:
                definition.aiProfile === 'boss'
                    ? this.content.system['system.enemy-boss-radius']
                    : this.content.system['system.enemy-radius'],
        });
        this.enemies.set(actorId, {
            actorId,
            definition,
            brain: new EnemyBrain({
                chaseRange: content.system['system.enemy-chase-range'],
                attackRange:
                    definition.attackRange * content.system['system.attack-range-world-scale'],
                attackInterval: definition.attackInterval,
            }),
        });
        return actorId;
    }

    private spawnBoss(): void {
        const actorId = this.spawnEnemy(this.encounter.bossDefinitionId, 1000, 1001);
        if (actorId !== null) {
            this.encounter.markBossSpawned(actorId);
        }
    }

    private registerSkills(): void {
        for (const skill of this.content.skills.values()) {
            this.skills.register(toSkillDefinition(skill));
        }
    }

    private updatePlayer(deltaTime: number): void {
        const player = this.world.getActor(this.playerId);
        if (player === null || player.health <= 0) {
            return;
        }

        const input = this.services.input.getSnapshot();
        const move = input.get('move', {
            x: 0,
            y: 0,
        });
        const speed = player.attributes.get('moveSpeed');
        const nextX = clamp(
            player.x + move.x * speed * deltaTime,
            -this.arenaHalfWidth,
            this.arenaHalfWidth,
        );
        const nextY = clamp(
            player.y + move.y * speed * deltaTime,
            -this.arenaHalfHeight,
            this.arenaHalfHeight,
        );
        this.world.moveActor(player.id, nextX, nextY);
        if (!this.movementNotified && (Math.abs(move.x) > 0.01 || Math.abs(move.y) > 0.01)) {
            this.movementNotified = true;
            void this.runtime.recordMoved();
        }

        const attack = input.get('attack', false);
        if (attack && this.playerAttackCooldown === 0) {
            this.playerAttack();
        }
        if (input.get('skill.primary', false)) {
            this.castPrimarySkill();
        }
    }

    private playerAttack(): void {
        const weaponId = this.content.system['system.starting-weapon'];
        const weapon = this.content.weapons.get(weaponId);
        if (weapon === undefined) {
            return;
        }
        const player = this.world.getActor(this.playerId);
        if (player === null) {
            return;
        }

        const target = this.world
            .queryNearby(player.x, player.y, weapon.range)
            .filter((actor) => actor.team === 'enemy' && actor.health > 0)
            .sort(
                (left, right) =>
                    Math.hypot(left.x - player.x, left.y - player.y) -
                    Math.hypot(right.x - player.x, right.y - player.y),
            )[0];
        if (target === undefined) {
            return;
        }

        const critical = this.criticalRandom.next() < player.attributes.get('criticalChance');
        const amount = this.world.applyDamage({
            sourceId: player.id,
            targetId: target.id,
            base: 0,
            ratio: this.content.system['system.player-basic-ratio'],
            flat: 0,
            isCritical: critical,
        });
        this.playerAttackCooldown = weapon.attackIntervalMs / 1000;
        this.views.showDamage(target.x, target.y, amount, critical);
        void this.runtime.recordAttacked();
    }

    private castPrimarySkill(): void {
        const weaponId = this.content.system['system.starting-weapon'];
        const skillId = this.content.weapons.get(weaponId)?.defaultSkillId;
        if (skillId === undefined || skillId.length === 0) {
            throw new DomainError(
                `Starting weapon has no default skill: ${weaponId}`,
                'missing-default-skill',
            );
        }
        const result = this.skills.cast(skillId, this.playerId, 'enemy');
        if (!result.ok) {
            return;
        }
        void this.runtime.recordPrimarySkill();
        const player = this.world.getActor(this.playerId);
        const skill = this.content.skills.get(skillId);
        if (player === null || skill === undefined) {
            return;
        }
        for (const target of this.world.queryNearby(player.x, player.y, skill.range)) {
            if (target.team !== 'enemy' || target.health <= 0) {
                continue;
            }
            this.world.applyDamage({
                sourceId: player.id,
                targetId: target.id,
                base: 0,
                ratio: skill.damageRatio / 100,
                flat: 0,
                isCritical: false,
            });
        }
    }

    private updateEnemies(deltaTime: number): void {
        const player = this.world.getActor(this.playerId);
        if (player === null) {
            return;
        }

        for (const runtime of this.enemies.values()) {
            const actor = this.world.getActor(runtime.actorId);
            if (actor === null || actor.health <= 0) {
                runtime.brain.die();
                continue;
            }
            const distance = Math.hypot(player.x - actor.x, player.y - actor.y);
            runtime.brain.setDistance(distance);
            const intent = runtime.brain.tick(deltaTime);
            if (intent === 'chase') {
                const step = runtime.definition.speed * deltaTime;
                this.world.moveActor(
                    actor.id,
                    actor.x + ((player.x - actor.x) / distance) * step,
                    actor.y + ((player.y - actor.y) / distance) * step,
                );
            } else if (intent === 'attack' && player.health > 0) {
                this.world.applyDamage({
                    sourceId: actor.id,
                    targetId: player.id,
                    base: 0,
                    ratio: 1,
                    flat: 0,
                    isCritical: false,
                });
            }
        }
        for (const [actorId, runtime] of Array.from(this.enemies.entries())) {
            const actor = this.world.getActor(runtime.actorId);
            if (actor !== null && actor.health <= 0) {
                this.views.releaseActor(actor.id);
                this.world.removeActor(actor.id);
                this.enemies.delete(actorId);
                this.encounter.recordDefeated(actorId);
                void this.runtime.recordEnemyDefeated(runtime.definition.id);
            }
        }
        if (this.encounter.shouldSpawnBoss) {
            this.spawnBoss();
            this.showOutcomeMessage('combat.boss');
            return;
        }
        if (this.encounter.isCleared && !this.cleared) {
            this.cleared = true;
            this.callbacks.onVictory();
            this.showOutcomeMessage('settlement.victory');
        }
    }

    private updateOutcome(): void {
        if (this.cleared) {
            return;
        }
        const player = this.world.getActor(this.playerId);
        if (player !== null && player.health <= 0) {
            this.cleared = true;
            this.callbacks.onDefeat();
            this.showOutcomeMessage('settlement.defeat');
        }
    }

    private showOutcomeMessage(key: string): void {
        this.messageLabel.string = this.localize(key);
        this.messageLabel.node.active = true;
    }

    private syncViews(): void {
        for (const actor of this.world.queryNearby(0, 0, 2000)) {
            this.views.syncActor(
                actor,
                actor.team === 'player'
                    ? new Color(248, 198, 92, 255)
                    : new Color(196, 72, 72, 255),
            );
        }
        this.views.syncProjectiles([]);
    }

    private updateHud(): void {
        const player = this.world.getActor(this.playerId);
        const health = player?.health ?? 0;
        const maxHealth = player?.attributes.get('maxHealth') ?? 1;
        const room = Array.from(this.content.rooms.values()).find(
            (entry) => entry.type === 'combat',
        );
        const totalEnemies = room?.enemyCountMax ?? 1;
        this.hudLabel.string = [
            `${this.localize('hud.health')} ${Math.ceil(health)} / ${Math.ceil(maxHealth)}`,
            `${this.localize('hud.room')} ${this.enemies.size} ${this.localize('quest.title')} / ${totalEnemies}`,
            this.localize('hud.attack-hint'),
            this.localize('hud.skill-hint'),
        ].join('\n');
    }

    private createHud(): { readonly hud: Label; readonly message: Label } {
        const hud = this.createLabel(
            'HUD',
            'HUD',
            new Vec3(-600, 320, 0),
            new Color(242, 244, 236, 255),
            22,
            0,
        );
        hud.horizontalAlign = Label.HorizontalAlign.LEFT;
        const message = this.createLabel(
            'Message',
            '',
            new Vec3(0, 40, 0),
            new Color(255, 214, 112, 255),
            42,
        );
        return { hud, message };
    }

    private createLabel(
        name: string,
        text: string,
        position: Vec3,
        color: Color,
        size: number,
        anchorX = 0.5,
    ): Label {
        const node = new Node(name);
        node.setPosition(position);
        this.node.addChild(node);
        const transform = node.addComponent(UITransform);
        transform.setContentSize(560, 160);
        transform.anchorX = anchorX;
        transform.anchorY = anchorX === 0 ? 1 : 0.5;
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = size;
        label.lineHeight = size + 6;
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.TOP;
        return label;
    }

    private drawArena(): void {
        const background = new Node('ArenaBackground');
        this.node.addChild(background);
        background.addComponent(UITransform).setContentSize(1280, 720);
        const graphics = background.addComponent(Graphics);
        graphics.fillColor = new Color(24, 28, 32, 255);
        graphics.rect(-640, -360, 1280, 720);
        graphics.fill();
        graphics.fillColor = new Color(36, 48, 43, 255);
        graphics.rect(-610, -330, 1220, 660);
        graphics.fill();
        graphics.strokeColor = new Color(79, 112, 92, 255);
        graphics.lineWidth = 2;
        for (let x = -600; x <= 600; x += 60) {
            graphics.moveTo(x, -330);
            graphics.lineTo(x, 330);
        }
        for (let y = -300; y <= 300; y += 60) {
            graphics.moveTo(-610, y);
            graphics.lineTo(610, y);
        }
        graphics.stroke();
    }

    private localize(key: string): string {
        return this.services.localization.translateRequired(key);
    }
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function toSkillDefinition(config: SkillConfig): SkillDefinition {
    return {
        ...config,
        shape: parseSkillShape(config.shape),
    };
}

function parseSkillShape(value: string): SkillShape {
    if (value === 'self' || value === 'arc' || value === 'line' || value === 'circle') {
        return value;
    }
    throw new DomainError(`Invalid skill shape: ${value}`, 'invalid-skill-shape');
}
