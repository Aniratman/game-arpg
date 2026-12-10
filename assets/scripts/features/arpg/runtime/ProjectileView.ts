import { Color, Graphics, Node } from 'cc';

export class ProjectileView {
    private readonly graphics: Graphics;

    public constructor(public readonly node: Node) {
        this.graphics = node.addComponent(Graphics);
    }

    public sync(x: number, y: number, radius: number, color: Color): void {
        this.node.active = true;
        this.node.setPosition(x, y);
        this.graphics.clear();
        this.graphics.fillColor = color;
        this.graphics.circle(0, 0, radius);
        this.graphics.fill();
    }
}
