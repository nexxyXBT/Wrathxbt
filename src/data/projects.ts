export interface ProjectItem {
  id: string;
  roman: string;
  title: string;
  subtitle: string;
  domain: string;
  url: string;
}

export const PROJECTS: ProjectItem[] = [
  {
    id: '01',
    roman: 'I',
    title: 'NINJA CAT',
    subtitle: 'Telegram Mini-Game Bot',
    domain: 't.me/PLAYninjacat_bot',
    url: 'https://t.me/PLAYninjacat_bot',
  },
  {
    id: '02',
    roman: 'II',
    title: 'TRUMPTY VAULT',
    subtitle: 'Meme Vault & Archive',
    domain: 'trumptymemecoin.com',
    url: 'https://trumptymemecoin.com/memes/#vault',
  },
  {
    id: '03',
    roman: 'III',
    title: 'MOONPAPER',
    subtitle: 'Interactive AI Research',
    domain: 'moonpaper.fun',
    url: 'https://moonpaper.fun/',
  },
  {
    id: '04',
    roman: 'IV',
    title: 'VELVET VAULT',
    subtitle: 'Confidential On-Chain Protocol',
    domain: 'velvet-vault.fun',
    url: 'https://velvet-vault.fun',
  },
  {
    id: '05',
    roman: 'V',
    title: 'SIGNET',
    subtitle: 'Encrypted Web3 App',
    domain: 'signett-cyan.vercel.app',
    url: 'https://signett-cyan.vercel.app/',
  },
];
