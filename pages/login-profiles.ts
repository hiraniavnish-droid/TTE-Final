interface LoginProfile {
  name: string;
  placeholderPortrait: number;
  portraitSrc?: string;
}

// Use the exact CRM account name when adding a team member's portrait.
export const loginProfiles: LoginProfile[] = [
  { name: 'Admin', placeholderPortrait: 18 },
  { name: 'Sonali', placeholderPortrait: 34 },
  { name: 'Prakash', placeholderPortrait: 21 },
  { name: 'Jigar', placeholderPortrait: 25 },
];
