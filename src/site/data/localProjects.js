/**
 * Projects that live in the code instead of Supabase, in the same shape as a
 * `projects` row. If a row with the same title is later added from /admin,
 * that row is used instead.
 */
export const localProjects = [
  {
    id: 'daily-diff',
    title: 'The Daily Diff',
    category: 'Hackathon',
    is_hackathon: true,
    hackathon_position: '2nd Place',
    image: './daily-diff.jpg',
    github: 'https://github.com/dev-ayomide/daily-diff',
    liveDemo: 'https://daily-diff.netlify.app',
    created_at: '2026-12-12T00:00:00Z',
  },
];
