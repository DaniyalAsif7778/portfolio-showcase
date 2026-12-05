import { useCallback, useEffect, useState } from 'react';
import { loadSupabaseClient } from '@/lib/loadSupabaseClient';

export type EducationEntry = {
  title: string;
  school: string;
  period: string;
};

export type AboutContent = {
  heading: string;
  subtitle: string;
  whoTitle: string;
  paragraphs: string[];
  location: string;
  email: string;
  phone: string;
  educationTitle: string;
  education: EducationEntry[];
  goalsTitle: string;
  goals: string[];
  languagesTitle: string;
  languages: string[];
};

export type SocialProfile = {
  id: string;
  platform: string;
  name: string;
  url: string;
  description: string;
  image_url: string;
};

export type SiteSettings = {
  profile_image: string | null;
  badge: string;
  name: string;
  tagline: string;
  intro: string;
  github_url: string;
  linkedin_url: string;
  linkedin_banner_url: string | null;
  resume_url: string;
  social_profiles: SocialProfile[];
  about: AboutContent;
  home_faqs: { question: string; answer: string }[];
  home_faqs_heading: string;
  home_faqs_title: string;
  home_contact_heading: string;
  home_contact_description: string;
};

export const linkedinProfileUrl = 'https://www.linkedin.com/in/daniyal-asif-25ba10332/';
export const getGithubUsername = (profileUrl: string): string => {
  try {
    const url = new URL(profileUrl);
    if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') return '';
    return url.pathname.split('/').filter(Boolean)[0] || '';
  } catch {
    return '';
  }
};

export const defaultAbout: AboutContent = {
  heading: 'About Me',
  subtitle: 'Get to know me better',
  whoTitle: 'Who I Am',
  paragraphs: [
    'I’m a MERN Stack Developer from Islamabad, Pakistan, with hands-on project experience building full stack web applications using MongoDB, Express.js, React.js, and Node.js.',
    'I build reusable React components, integrate REST APIs, manage application state, and deploy frontend and backend applications. I’m interested in maintainable architecture, scalable backend design, and AI powered development.',
  ],
  location: 'Islamabad, Pakistan',
  email: 'danyalasif.dev@gmail.com',
  phone: '0312 1982877',
  educationTitle: 'Education',
  education: [
    { title: 'Intermediate Computer Science (ICS)', school: 'Superior College Pindsultani', period: 'Jan 2023 to Jan 2027' },
    { title: 'Matric in Computer Science', school: 'SPIRIT SCHOOL Basal', period: 'Jan 2021 to Jan 2023' },
  ],
  goalsTitle: 'Currently Exploring',
  goals: [
    'Agentic AI and AI agents',
    'Tool calling and Retrieval-Augmented Generation (RAG)',
    'System design and scalable backend architecture',
  ],
  languagesTitle: 'Languages',
  languages: ['Urdu (Native)', 'English (Fluent)'],
};

export const defaultSettings: SiteSettings = {
  profile_image: null,
  badge: 'MERN Stack Developer',
  name: 'Daniyal Asif',
  tagline: 'Full stack MERN developer building practical web applications.',
  intro:
    'MERN Stack Developer building responsive web applications with React, Node.js, Express, and MongoDB. I care about maintainable code, useful interfaces, and reliable API integrations.',
  github_url: 'https://github.com/DaniyalAsif7778',
  linkedin_url: linkedinProfileUrl,
  linkedin_banner_url: null,
  resume_url: '/Daniyal_Asif_CV.pdf',
  social_profiles: [],
  about: defaultAbout,
  home_faqs: [],
  home_faqs_heading: '',
  home_faqs_title: '',
  home_contact_heading: 'Have a good idea?\nLet’s make it real.',
  home_contact_description: 'I’m open to thoughtful collaborations, frontend opportunities, and projects that make the web easier to use.',
};

export const useSiteSettings = () => {
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { supabase } = await loadSupabaseClient();
      const { data, error: queryError } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
      if (queryError) {
        setError(queryError.message);
        return;
      }
      if (!data) {
        setError('No site settings row exists in Supabase.');
        return;
      }

      const row = data as unknown as Record<string, unknown>;
      const savedAbout = (row.about_content as Partial<AboutContent>) || {};
      const about = {
        ...defaultAbout,
        ...savedAbout,
        paragraphs: Array.isArray(savedAbout.paragraphs) ? savedAbout.paragraphs.filter((item): item is string => typeof item === 'string') : defaultAbout.paragraphs,
        education: Array.isArray(savedAbout.education)
          ? savedAbout.education.filter((item): item is EducationEntry => Boolean(item && typeof item.title === 'string' && typeof item.school === 'string' && typeof item.period === 'string'))
          : defaultAbout.education,
        goals: Array.isArray(savedAbout.goals) ? savedAbout.goals.filter((item): item is string => typeof item === 'string') : defaultAbout.goals,
        languages: Array.isArray(savedAbout.languages) ? savedAbout.languages.filter((item): item is string => typeof item === 'string') : defaultAbout.languages,
      };
      setSettings({
        ...defaultSettings,
        ...(row as unknown as SiteSettings),
        intro: typeof row.intro === 'string' && row.intro.trim() ? row.intro : defaultSettings.intro,
        tagline: typeof row.tagline === 'string' && row.tagline.trim() ? row.tagline : defaultSettings.tagline,
        resume_url: typeof row.resume_url === 'string' && row.resume_url.trim() ? row.resume_url : defaultSettings.resume_url,
        social_profiles: Array.isArray(row.social_profiles)
          ? row.social_profiles.filter((item): item is SocialProfile => Boolean(
            item && typeof item.id === 'string' && typeof item.platform === 'string' &&
            typeof item.name === 'string' && typeof item.url === 'string' &&
            typeof item.description === 'string' && typeof item.image_url === 'string',
          ))
          : [],
        about,
        home_faqs: Array.isArray(row.home_faqs) ? row.home_faqs.filter((item): item is { question: string; answer: string } => Boolean(item && typeof item.question === 'string' && typeof item.answer === 'string')) : [],
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load site settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    let active = true;
    let removeChannel: (() => void) | undefined;
    void loadSupabaseClient().then(({ supabase }) => {
      if (!active) return;
      const settingsUpdates = supabase
        .channel('site-settings-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings', filter: 'id=eq.1' }, () => {
          void reload();
        })
        .subscribe();
      removeChannel = () => { void supabase.removeChannel(settingsUpdates); };
    }).catch(() => undefined);
    return () => {
      active = false;
      removeChannel?.();
    };
  }, [reload]);

  return { settings, loading, reload, error };
};
