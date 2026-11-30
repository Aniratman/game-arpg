import { Color, Label, Node, UITransform } from 'cc';

export class DamageTextView {
    private readonly label: Label;

    public constructor(public readonly node: Node) {
        this.node.addComponent(UITransform).setContentSize(120, 36);
        this.label = this.node.addComponent(Label);
        this.label.fontSize = 22;
        this.label.lineHeight = 24;
        this.label.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.label.verticalAlign = Label.VerticalAlign.CENTER;
        this.label.color = new Color(255, 228, 140, 255);
    }

    public show(x: number, y: number, amount: number, critical: boolean): void {
        this.node.active = true;
        this.node.setPosition(x, y + 30);
        this.label.string = critical ? `CRIT ${amount}` : `${amount}`;
        this.label.fontSize = critical ? 28 : 20;
    }
}
