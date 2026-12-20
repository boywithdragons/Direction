import { describe, expect, it } from 'vitest';
import { isKnownUser, scopedKey, USER_TABS } from '../src/features/auth/session';

describe('fixed accounts', () => {
  it('matches usernames with exact case', () => {
    expect(isKnownUser('NuLl')).toBe(true);
    expect(isKnownUser('null')).toBe(false);
    expect(isKnownUser('NULL')).toBe(false);
    expect(USER_TABS.NuLl).toBe('Sheet3');
  });
  it('uses distinct cache namespaces if client caches are added', () => {
    expect(scopedKey('NuLl', 'jobs')).not.toBe(scopedKey('missdragon', 'jobs'));
  });
});
