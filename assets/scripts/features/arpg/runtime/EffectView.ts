import { Color, Graphics, Node } from 'cc';

export class EffectView {
    private readonly graphics: Graphics;

    public constructor(public readonly node: Node) {
        this.graphics = node.addComponent(Graphics);
    }

    public flash(x: number, y: number, radius: number, color: Color): void {
        this.node.active = true;
        this.node.setPosition(x, y);
        this.graphics.clear();
        this.graphics.strokeColor = color;
        this.graphics.lineWidth = 3;
        this.graphics.circle(0, 0, radius);
        this.graphics.stroke();
    }
}
