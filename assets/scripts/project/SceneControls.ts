import { Color, Graphics, Label, Node, UITransform } from 'cc';

export function addSceneLabel(
    parent: Node,
    text: string,
    x: number,
    y: number,
    fontSize: number,
    color: Color = Color.WHITE,
): Label {
    const node = new Node(text);
    node.layer = parent.layer;
    node.setPosition(x, y, 0);
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(560, fontSize * 2);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 6;
    label.color = color;
    return label;
}

export function addSceneButton(
    parent: Node,
    name: string,
    text: string,
    x: number,
    y: number,
    width: number,
    accent: Color,
    press: () => void,
): Label {
    const button = new Node(name);
    button.layer = parent.layer;
    button.setPosition(x, y, 0);
    const height = 64;
    parent.addChild(button);
    button.addComponent(UITransform).setContentSize(width, height);
    const graphics = button.addComponent(Graphics);
    graphics.fillColor = accent;
    graphics.roundRect(-width / 2, -height / 2, width, height, 12);
    graphics.fill();

    const label = addSceneLabel(button, text, 0, 0, 25, new Color(15, 22, 36));
    button.on(Node.EventType.TOUCH_END, press);
    return label;
}
