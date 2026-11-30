import type { GuidePresenter } from '../../../framework/modules/guide';

export class ArpgGuidePresenter implements GuidePresenter {
    private current: string | null = null;

    public async showStep(stepId: string): Promise<void> {
        this.current = stepId;
    }

    public async hideStep(_stepId: string): Promise<void> {
        this.current = null;
    }

    public get currentStep(): string | null {
        return this.current;
    }
}
