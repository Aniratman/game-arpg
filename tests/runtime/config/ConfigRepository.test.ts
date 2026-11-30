import { describe, expect, it } from 'vitest';

import { ConfigRepository, DomainError } from '@framework/kernel';

interface SkillRow {
    readonly id: string;
    readonly damageRatio: number;
}

describe('只读配置仓库', () => {
    it('按主键读取且拒绝重复注册', () => {
        const repository = new ConfigRepository();
        repository.register<SkillRow>('arpg.combat.Skill', [
            {
                id: 'slash',
                damageRatio: 1.2,
            },
        ]);

        const table = repository.getTable<SkillRow>('arpg.combat.Skill');

        expect(table.getById('slash')?.damageRatio).toBe(1.2);
        expect(() => repository.register<SkillRow>('arpg.combat.Skill', [])).toThrow(DomainError);
    });

    it('拒绝重复主键和空主键', () => {
        const repository = new ConfigRepository();

        expect(() =>
            repository.register<SkillRow>('arpg.combat.Skill', [
                { id: 'slash', damageRatio: 1 },
                { id: 'slash', damageRatio: 2 },
            ]),
        ).toThrow(DomainError);

        expect(() =>
            repository.register<SkillRow>('arpg.combat.Skill', [{ id: '', damageRatio: 3 }]),
        ).toThrow(DomainError);
    });
});
