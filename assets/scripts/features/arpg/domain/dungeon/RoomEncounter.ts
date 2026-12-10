export class RoomEncounter {
    private readonly remainingEnemies = new Set<string>();
    private bossActorId: string | null = null;
    private bossSpawned = false;
    private cleared = false;

    public constructor(public readonly bossDefinitionId: string) {}

    public registerEnemy(actorId: string): void {
        this.remainingEnemies.add(actorId);
    }

    public recordDefeated(actorId: string): void {
        if (actorId === this.bossActorId) {
            this.cleared = true;
            return;
        }
        this.remainingEnemies.delete(actorId);
    }

    public markBossSpawned(actorId: string): void {
        this.bossActorId = actorId;
        this.bossSpawned = true;
    }

    public get shouldSpawnBoss(): boolean {
        return !this.bossSpawned && !this.cleared && this.remainingEnemies.size === 0;
    }

    public get isCleared(): boolean {
        return this.cleared;
    }
}
