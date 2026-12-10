import { Button, Color, Graphics, Label, Node, UITransform, Vec3 } from 'cc';

export interface ArpgScreenAction {
    readonly label: string;
    readonly onClick: () => void | Promise<void>;
}

export interface ArpgRewardScreenOption {
    readonly title: string;
    readonly detail: string;
    readonly actionLabel: string;
    readonly onClick: () => void | Promise<void>;
}

export interface ArpgPanelScreenViewModel {
    readonly kind: 'panel';
    readonly title: string;
    readonly subtitle: string;
    readonly lines: readonly string[];
    readonly actions: readonly ArpgScreenAction[];
}

export interface ArpgRewardScreenViewModel {
    readonly kind: 'rewards';
    readonly title: string;
    readonly subtitle: string;
    readonly options: readonly ArpgRewardScreenOption[];
}

export type ArpgScreenViewModel = ArpgPanelScreenViewModel | ArpgRewardScreenViewModel;

/**
 * 用代码绘制 Bundle 中的空 Prefab 占位页面。
 *
 * 页面只在首次打开或参数刷新时重建；战斗中的高频节点仍由对象池负责。
 */
export class ArpgUiScreenView {
    public static render(node: Node, view: ArpgScreenViewModel): void {
        clearChildren(node);
        const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
        transform.setContentSize(1280, 720);
        drawBackdrop(node);

        switch (view.kind) {
            case 'panel':
                renderPanel(node, view);
                break;
            case 'rewards':
                renderRewards(node, view);
                break;
        }
    }
}

function renderPanel(node: Node, view: ArpgPanelScreenViewModel): void {
    drawPanel(node, 920, 560);
    createLabel(node, view.title, new Vec3(0, 220), 44, new Color(246, 229, 180, 255));
    createLabel(node, view.subtitle, new Vec3(0, 158), 22, new Color(188, 205, 196, 255));

    view.lines.slice(0, 9).forEach((line, index) => {
        createLabel(
            node,
            line,
            new Vec3(0, 92 - index * 38),
            22,
            new Color(222, 228, 218, 255),
            760,
        );
    });

    view.actions.slice(0, 3).forEach((action, index) => {
        createButton(
            node,
            action.label,
            new Vec3(0, -132 - index * 78),
            new Color(62, 96, 78, 255),
            action.onClick,
        );
    });
}

function renderRewards(node: Node, view: ArpgRewardScreenViewModel): void {
    drawPanel(node, 1120, 600);
    createLabel(node, view.title, new Vec3(0, 230), 42, new Color(246, 229, 180, 255));
    createLabel(node, view.subtitle, new Vec3(0, 170), 22, new Color(188, 205, 196, 255));

    const spacing = 320;
    view.options.slice(0, 3).forEach((option, index) => {
        const x = (index - (Math.min(view.options.length, 3) - 1) / 2) * spacing;
        drawCard(node, x, -10, 274, 286);
        createLabel(node, option.title, new Vec3(x, 64), 26, new Color(248, 198, 92, 255), 232);
        createLabel(node, option.detail, new Vec3(x, -22), 18, new Color(210, 219, 210, 255), 220);
        createButton(
            node,
            option.actionLabel,
            new Vec3(x, -156),
            new Color(62, 96, 78, 255),
            option.onClick,
        );
    });
}

function drawBackdrop(node: Node): void {
    const backdrop = new Node('Backdrop');
    node.addChild(backdrop);
    backdrop.addComponent(UITransform).setContentSize(1280, 720);
    const graphics = backdrop.addComponent(Graphics);
    graphics.fillColor = new Color(8, 12, 14, 222);
    graphics.rect(-640, -360, 1280, 720);
    graphics.fill();
}

function drawPanel(node: Node, width: number, height: number): void {
    const panel = new Node('Panel');
    node.addChild(panel);
    panel.addComponent(UITransform).setContentSize(width, height);
    const graphics = panel.addComponent(Graphics);
    graphics.fillColor = new Color(29, 38, 36, 250);
    graphics.roundRect(-width / 2, -height / 2, width, height, 10);
    graphics.fill();
    graphics.strokeColor = new Color(111, 143, 121, 255);
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 10);
    graphics.stroke();
}

function drawCard(node: Node, x: number, y: number, width: number, height: number): void {
    const card = new Node('RewardCard');
    node.addChild(card);
    card.setPosition(x, y);
    card.addComponent(UITransform).setContentSize(width, height);
    const graphics = card.addComponent(Graphics);
    graphics.fillColor = new Color(40, 49, 45, 255);
    graphics.roundRect(-width / 2, -height / 2, width, height, 8);
    graphics.fill();
    graphics.strokeColor = new Color(88, 112, 95, 255);
    graphics.lineWidth = 1.5;
    graphics.roundRect(-width / 2, -height / 2, width, height, 8);
    graphics.stroke();
}

function createButton(
    parent: Node,
    text: string,
    position: Vec3,
    color: Color,
    onClick: () => void | Promise<void>,
): Node {
    const node = new Node('ActionButton');
    parent.addChild(node);
    node.setPosition(position);
    node.addComponent(UITransform).setContentSize(240, 58);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = color;
    graphics.roundRect(-120, -29, 240, 58, 8);
    graphics.fill();
    graphics.strokeColor = new Color(151, 178, 153, 255);
    graphics.lineWidth = 1;
    graphics.roundRect(-120, -29, 240, 58, 8);
    graphics.stroke();

    const button = node.addComponent(Button);
    button.transition = Button.Transition.NONE;
    button.target = node;
    node.on(Button.EventType.CLICK, () => {
        void onClick();
    });

    createLabel(node, text, Vec3.ZERO, 22, new Color(238, 242, 231, 255), 214);
    return node;
}

function createLabel(
    parent: Node,
    text: string,
    position: Vec3,
    fontSize: number,
    color: Color,
    width = 840,
): Label {
    const node = new Node('Label');
    parent.addChild(node);
    node.setPosition(position);
    node.addComponent(UITransform).setContentSize(width, fontSize + 12);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 8;
    label.color = color;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.enableWrapText = true;
    return label;
}

function clearChildren(node: Node): void {
    for (const child of [...node.children]) {
        child.removeFromParent();
        child.destroy();
    }
}
