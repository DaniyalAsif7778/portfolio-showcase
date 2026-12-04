import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';

interface GitHubProfile {
  login: string;
  avatar_url: string;
  html_url: string;
  name: string;
  bio: string;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
}

interface GitHubRepo {
  id: number;
  name: string;
  description: string;
  html_url: string;
  stargazers_count: number;
  forks_count: number;
  language: string;
  updated_at: string;
}

interface GitHubState {
  profile: GitHubProfile | null;
  repos: GitHubRepo[];
  loading: boolean;
  error: string | null;
  currentRequestId?: string;
}

const initialState: GitHubState = {
  profile: null,
  repos: [],
  loading: false,
  error: null,
};

export const fetchGitHubData = createAsyncThunk(
  'github/fetchData',
  async (username: string, { rejectWithValue, signal }) => {
    try {
      const [profileRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${username}`, { signal }),
        fetch(`https://api.github.com/users/${username}/repos?sort=updated&per_page=6`, { signal }),
      ]);

      if (!profileRes.ok || !reposRes.ok) {
        console.error('GitHub API responded with a non-OK status');
        throw new Error('unavailable');
      }

      const profile = await profileRes.json();
      const repos = await reposRes.json();

      return { profile, repos };
    } catch (error) {
      if (signal.aborted) throw error;
      console.error('GitHub data fetch failed:', error);
      return rejectWithValue('Unable to load GitHub data right now. Please try again later.');
    }
  }
);

const githubSlice = createSlice({
  name: 'github',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchGitHubData.pending, (state, action) => {
        state.currentRequestId = action.meta.requestId;
        state.loading = true;
        state.error = null;
        state.profile = null;
        state.repos = [];
      })
      .addCase(fetchGitHubData.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = undefined;
        state.loading = false;
        state.profile = action.payload.profile;
        state.repos = action.payload.repos;
      })
      .addCase(fetchGitHubData.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = undefined;
        state.loading = false;
        state.error = action.meta.aborted ? null : action.payload as string;
      });
  },
});

export default githubSlice.reducer;
