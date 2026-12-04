import type { ImageMetadata } from 'astro';
import portrait from '../assets/portrait.png';
import projectOne from '../assets/project-one.png';
import projectTwo from '../assets/project-two.png';
import projectThree from '../assets/project-three.png';

export interface Link { label: string; href: string }
export interface Project { name: string; summary: string; role: string; year: string; href: string; image: ImageMetadata; alt: string }
export interface Hobby { name: string; shape: 'loop' | 'coil' | 'hills' | 'rings' }
export interface Award { name: string; giver: string; year: string }
export interface Site {
  name: string; summary: string; bio: string; origins: string[]; location: string;
  email: string; portrait: ImageMetadata; portraitAlt: string;
  projects: Project[]; hobbies: Hobby[]; awards: Award[]; links: Link[];
}

/** Everything on the site except the journal. The name is real; the rest is placeholder text. */
export const site: Site = {
  name: 'Axel Gabriel',
  summary: 'One sentence on what you make and who you make it for.',
  bio: 'Two or three sentences about you. Where you started, what you care about, and the kind of work you want to do next.',
  origins: ['City, Country.', 'School or company.'],
  location: 'City, Country',
  email: 'you@example.com',
  portrait,
  portraitAlt: 'Stand-in portrait: a mannequin head with closed eyes',
  projects: [
    { name: 'Project one', summary: 'One line on what it does.', role: 'Your role', year: 'year', href: 'https://example.com', image: projectOne, alt: 'Stand-in picture: a sphere' },
    { name: 'Project two', summary: 'One line on what it does.', role: 'Your role', year: 'year', href: 'https://example.com', image: projectTwo, alt: 'Stand-in picture: a cube' },
    { name: 'Project three', summary: 'One line on what it does.', role: 'Your role', year: 'year', href: 'https://example.com', image: projectThree, alt: 'Stand-in picture: a ring' },
  ],
  hobbies: [
    { name: 'Hobby one', shape: 'loop' },
    { name: 'Hobby two', shape: 'coil' },
    { name: 'Hobby three', shape: 'hills' },
    { name: 'Hobby four', shape: 'rings' },
  ],
  awards: [
    { name: 'Award one', giver: 'Giver', year: 'year' },
    { name: 'Award two', giver: 'Giver', year: 'year' },
    { name: 'Award three', giver: 'Giver', year: 'year' },
    { name: 'Award four', giver: 'Giver', year: 'year' },
  ],
  links: [
    { label: 'LinkedIn', href: 'https://example.com' },
    { label: 'GitHub', href: 'https://example.com' },
    { label: 'Resume', href: 'https://example.com' },
  ],
};
