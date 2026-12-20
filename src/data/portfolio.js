// Portfolio content. Edit this file to personalize the site.
// Schema: PROJECT_ARCHITECTURE.md §9.
export const portfolio = {
  profile: {
    name: '[Your Name]',
    title: '[Your Title]',
    tagline: 'Building fast, delightful software — from pixels to production.',
    location: '[City, Country]',
    bio: 'Write a short bio here: who you are, what you build, and what you care about. Two or three sentences work best on the card; the Read More view can hold more.',
    resumeUrl: '#',
    avatarInitials: 'YN',
  },
  experience: [
    {
      company: '[Company Name 1]',
      role: '[Job Title]',
      years: '2024 – Present',
      location: 'Remote',
      summary: 'One-line summary of your scope and impact in this role.',
      highlights: [
        'Led the redesign of a core product surface used by 1M+ users.',
        'Cut page load time by 40% through bundle splitting and caching.',
        'Mentored 4 engineers and introduced weekly design reviews.',
      ],
      metrics: [
        { label: 'Users', value: '1M+' },
        { label: 'Perf gain', value: '40%' },
        { label: 'Team', value: '6' },
      ],
      stack: ['TypeScript', 'React', 'Node.js', 'AWS'],
      url: '#',
    },
    {
      company: '[Company Name 2]',
      role: '[Job Title]',
      years: '2021 – 2024',
      location: '[City]',
      summary: 'One-line summary of your scope and impact in this role.',
      highlights: [
        'Built a real-time analytics pipeline processing 2B events/day.',
        'Shipped the public API and its developer documentation.',
      ],
      metrics: [
        { label: 'Events/day', value: '2B' },
        { label: 'Uptime', value: '99.95%' },
      ],
      stack: ['Go', 'Kafka', 'PostgreSQL', 'Kubernetes'],
      url: '#',
    },
    {
      company: '[Company Name 3]',
      role: '[Job Title]',
      years: '2019 – 2021',
      location: '[City]',
      summary: 'One-line summary of your scope and impact in this role.',
      highlights: [
        'Delivered 12 client projects end to end.',
        'Introduced automated testing, raising coverage from 20% to 80%.',
      ],
      metrics: [
        { label: 'Projects', value: '12' },
        { label: 'Coverage', value: '80%' },
      ],
      stack: ['JavaScript', 'Vue', 'Python', 'Docker'],
      url: '#',
    },
  ],
  skills: [
    {
      category: 'Frontend',
      items: [
        { name: 'JavaScript', level: 95 },
        { name: 'TypeScript', level: 90 },
        { name: 'React', level: 90 },
        { name: 'Three.js', level: 80 },
      ],
    },
    {
      category: 'Backend',
      items: [
        { name: 'Node.js', level: 88 },
        { name: 'Python', level: 80 },
        { name: 'PostgreSQL', level: 78 },
        { name: 'GraphQL', level: 72 },
      ],
    },
    {
      category: 'Cloud & Tools',
      items: [
        { name: 'AWS', level: 75 },
        { name: 'Docker', level: 82 },
        { name: 'Git', level: 92 },
        { name: 'Figma', level: 70 },
      ],
    },
  ],
  projects: [
    {
      name: '[Project Name 1]',
      description: '[Short Description] — what it does in one line.',
      longDescription:
        'Describe the problem, your approach, and the outcome. Mention the hardest technical challenge and how you solved it. This text appears in the Read More view.',
      stack: ['Three.js', 'WebGL', 'Vite'],
      metrics: [
        { label: 'Stars', value: '1.2k' },
        { label: 'FPS', value: '60' },
      ],
      links: [
        { label: 'Live demo', url: '#' },
        { label: 'Source', url: '#' },
      ],
    },
    {
      name: '[Project Name 2]',
      description: '[Short Description] — what it does in one line.',
      longDescription:
        'Describe the problem, your approach, and the outcome. Mention the hardest technical challenge and how you solved it. This text appears in the Read More view.',
      stack: ['React', 'Node.js', 'PostgreSQL'],
      metrics: [
        { label: 'Users', value: '10k' },
        { label: 'Latency', value: '<50ms' },
      ],
      links: [
        { label: 'Live demo', url: '#' },
        { label: 'Source', url: '#' },
      ],
    },
  ],
  contact: {
    email: 'you@example.com',
    github: 'https://github.com/your-handle',
    linkedin: 'https://www.linkedin.com/in/your-handle',
    message: 'Open to new roles, collaborations and interesting problems. Say hello!',
  },
};
