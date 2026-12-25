export interface ProjectItem {
  id: string;
  roman: string;
  title: string;
  subtitle: string;
  domain: string;
  url: string;
  preview: string;
}

export const PROJECTS: ProjectItem[] = [
  {
    id: '01',
    roman: 'I',
    title: 'NINJA CAT',
    subtitle: 'Telegram Mini-Game Bot',
    domain: 't.me/PLAYninjacat_bot',
    url: 'https://t.me/PLAYninjacat_bot',
    preview: '/assets/previews/ninja-cat.webp',
  },
  {
    id: '02',
    roman: 'II',
    title: 'TRUMPTY VAULT',
    subtitle: 'Meme Gallery & Download Vault',
    domain: 'trumptymemecoin.com',
    url: 'https://trumptymemecoin.com/memes/#vault',
    preview: '/assets/previews/trumpty-vault.webp',
  },
  {
    id: '03',
    roman: 'III',
    title: 'MOONPAPER',
    subtitle: '4K Wallpapers Gallery',
    domain: 'moonpaper.fun',
    url: 'https://moonpaper.fun/',
    preview: '/assets/previews/moonpaper.webp',
  },
  {
    id: '04',
    roman: 'IV',
    title: 'VELVET VAULT',
    subtitle: 'Confidential On-Chain Vault Game',
    domain: 'velvet-vault.fun',
    url: 'https://velvet-vault.fun',
    preview: '/assets/previews/velvet-vault.webp',
  },
  {
    id: '05',
    roman: 'V',
    title: 'SIGNET',
    subtitle: 'Confidential Payroll on BNB Chain',
    domain: 'signett-cyan.vercel.app',
    url: 'https://signett-cyan.vercel.app/',
    preview: '/assets/previews/signet.webp',
  },
];
