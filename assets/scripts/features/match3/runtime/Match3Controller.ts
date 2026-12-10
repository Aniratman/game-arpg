import { _decorator, Color, Component, Graphics, Label, Node, UITransform, Vec3 } from 'cc';
import type { EventTouch } from 'cc';

import { Match3Composition } from '../composition/Match3Composition';
import type { Match3Board, Match3Rules } from '../domain/Match3Board';

const { ccclass } = _decorator;
const palette = [
    new Color(244, 111, 111),
    new Color(92, 191, 244),
    new Color(130, 215, 147),
    new Color(248, 199, 105),
    new Color(189, 145, 244),
    new Color(247, 149, 200),
];
const boardSize = 432;

@ccclass('Match3Controller')
export class Match3Controller extends Component {
    private readonly composition = new Match3Composition();
    private destroyed = false;
    private board?: Match3Board;
    private panel?: UITransform;
    private tiles?: Graphics;
    private status?: Label;
    private selected: number | undefined;
    private best = 0;

    protected override start(): void {
        this.status = this.addLabel('MATCH 3 · LOADING', 0, 308, 28);
        void this.initialize().catch((error: unknown) => {
            if (!this.destroyed && this.status !== undefined) {
                this.status.string = 'Match3 could not start';
                console.error('[Match3] Startup failed', error);
            }
        });
    }

    protected override onDestroy(): void {
        this.destroyed = true;
        this.composition.dispose();
    }

    private async initialize(): Promise<void> {
        const started = await this.composition.start(this.node);
        if (this.destroyed || started === undefined) {
            return;
        }
        const { rules, best } = started;
        this.best = best;
        const boardNode = new Node('Match3Board');
        this.node.addChild(boardNode);
        boardNode.layer = this.node.layer;
        this.panel = boardNode.addComponent(UITransform);
        this.panel.setContentSize(boardSize, boardSize);
        this.tiles = boardNode.addComponent(Graphics);
        boardNode.on(Node.EventType.TOUCH_END, this.chooseTile, this);
        const restart = this.addLabel('RESTART', 0, -290, 26);
        restart.node.on(Node.EventType.TOUCH_END, () => this.restart(rules), this);
        this.restart(rules);
    }

    private restart(rules: Match3Rules): void {
        this.selected = undefined;
        this.board = this.composition.createBoard(rules);
        this.render();
    }

    private chooseTile(event: EventTouch): void {
        const { board, panel } = this;
        if (board === undefined || panel === undefined || board.remaining <= 0) {
            return;
        }
        const touch = event.getUILocation();
        const pos = panel.convertToNodeSpaceAR(new Vec3(touch.x, touch.y, 0));
        const { columns, rows } = board.rules;
        const col = Math.floor(((pos.x + boardSize / 2) / boardSize) * columns);
        const row = Math.floor(((boardSize / 2 - pos.y) / boardSize) * rows);
        if (col < 0 || col >= columns || row < 0 || row >= rows) {
            return;
        }
        this.select(row * columns + col);
    }

    public select(index: number): void {
        const board = this.board;
        if (
            board === undefined ||
            board.remaining <= 0 ||
            !Number.isInteger(index) ||
            index < 0 ||
            index >= board.tiles.length
        ) {
            return;
        }
        const first = this.selected;
        this.selected = index === first ? undefined : index;
        if (first !== undefined && board.swap(first, index)) {
            this.selected = undefined;
            this.composition.playCue('sfx_match3_tiles_match');
            if (board.remaining === 0 && board.score > this.best) {
                this.best = board.score;
                void this.composition.saveBest(this.best).then((result) => {
                    if (!result.ok) {
                        console.warn('[Match3] Could not save best score', result.error);
                    }
                });
            }
        }
        this.render();
    }

    private render(): void {
        const { board, tiles, status } = this;
        if (board === undefined || tiles === undefined || status === undefined) {
            return;
        }
        status.string =
            board.remaining === 0
                ? `ROUND COMPLETE   |   SCORE ${board.score}   |   BEST ${this.best}`
                : `MATCH 3   |   SCORE ${board.score}   |   MOVES ${board.remaining}   |   BEST ${this.best}`;
        const { rows, columns } = board.rules;
        const width = boardSize / columns;
        const height = boardSize / rows;
        tiles.clear();
        board.tiles.forEach((color, index) => {
            const x = (index % columns) * width - boardSize / 2;
            const y = boardSize / 2 - (Math.floor(index / columns) + 1) * height;
            tiles.fillColor = palette[color] ?? Color.WHITE;
            tiles.roundRect(x + 4, y + 4, width - 8, height - 8, 9);
            tiles.fill();
            if (index === this.selected) {
                tiles.strokeColor = Color.WHITE;
                tiles.lineWidth = 3;
                tiles.roundRect(x + 2, y + 2, width - 4, height - 4, 9);
                tiles.stroke();
            }
        });
    }

    private addLabel(text: string, x: number, y: number, size: number): Label {
        const node = new Node(text);
        node.layer = this.node.layer;
        this.node.addChild(node);
        node.setPosition(x, y, 0);
        const transform = node.addComponent(UITransform);
        transform.setContentSize(580, 54);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = size;
        label.lineHeight = 38;
        return label;
    }
}
