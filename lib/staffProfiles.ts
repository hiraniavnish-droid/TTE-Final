interface LoginProfile {
  name: string;
  placeholderPortrait: number;
  portraitSrc?: string;
}

// Use the exact CRM account name when adding a team member's portrait.
export const loginProfiles: LoginProfile[] = [
  { name: 'Admin', placeholderPortrait: 18, portraitSrc: '/staff-portraits/admin.png' },
  { name: 'Sonali', placeholderPortrait: 34, portraitSrc: '/staff-portraits/sonali.png' },
  { name: 'Prakash', placeholderPortrait: 21, portraitSrc: '/staff-portraits/prakash.png' },
  { name: 'Jigar', placeholderPortrait: 25, portraitSrc: '/staff-portraits/jigar.png' },
  { name: 'Dhruv', placeholderPortrait: 32, portraitSrc: '/staff-portraits/dhruv.png' },
];
