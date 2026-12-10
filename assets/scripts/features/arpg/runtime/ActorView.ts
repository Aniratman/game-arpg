import { Color, Graphics, Node } from 'cc';

import type { CombatActor } from '../domain/combat/CombatWorld';

export class ActorView {
    private readonly graphics: Graphics;

    public constructor(public readonly node: Node) {
        this.graphics = node.addComponent(Graphics);
    }

    public sync(actor: CombatActor, color: Color): void {
        this.node.active = actor.health > 0;
        this.node.setPosition(actor.x, actor.y);
        this.graphics.clear();
        this.graphics.fillColor = color;
        this.graphics.circle(0, 0, actor.radius);
        this.graphics.fill();

        const maxHealth = Math.max(1, actor.attributes.get('maxHealth'));
        const ratio = Math.max(0, actor.health / maxHealth);
        this.graphics.fillColor = new Color(20, 20, 24, 210);
        this.graphics.rect(-actor.radius, actor.radius + 8, actor.radius * 2, 4);
        this.graphics.fill();
        this.graphics.fillColor = new Color(74, 222, 128, 255);
        this.graphics.rect(-actor.radius, actor.radius + 8, actor.radius * 2 * ratio, 4);
        this.graphics.fill();
    }
}
