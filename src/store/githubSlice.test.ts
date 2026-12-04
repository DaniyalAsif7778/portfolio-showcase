import { describe, expect, it } from 'vitest';
import githubReducer, { fetchGitHubData } from './githubSlice';

describe('GitHub profile request ordering', () => {
  it('ignores a late response from an older request', () => {
    const olderProfile = {
      login: 'older-user', avatar_url: '', html_url: '', name: '', bio: '',
      public_repos: 0, followers: 0, following: 0, created_at: '',
    };
    const latestProfile = {
      ...olderProfile, login: 'latest-user',
    };
    let state = githubReducer(undefined, fetchGitHubData.pending('older-request', 'older-user'));
    state = githubReducer(state, fetchGitHubData.pending('latest-request', 'latest-user'));

    state = githubReducer(state, fetchGitHubData.fulfilled(
      { profile: olderProfile, repos: [] }, 'older-request', 'older-user',
    ));
    expect(state).toMatchObject({ loading: true, profile: null, repos: [] });

    state = githubReducer(state, fetchGitHubData.fulfilled(
      { profile: latestProfile, repos: [] }, 'latest-request', 'latest-user',
    ));
    expect(state).toMatchObject({ loading: false, profile: latestProfile, error: null });
  });
});
