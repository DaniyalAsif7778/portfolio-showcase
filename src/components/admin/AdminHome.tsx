import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { adminCall, adminUpload } from '@/lib/adminApi';
import { useSiteSettings, SiteSettings } from '@/hooks/useSiteSettings';
import FieldHelp, { FieldLabel } from '@/components/admin/FieldHelp';

const AdminHome = () => {
  const { settings, loading, reload, error } = useSiteSettings();
  const [form, setForm] = useState<SiteSettings>(settings);
  const [homeFaqs, setHomeFaqs] = useState(settings.home_faqs);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'profile' | 'banner' | 'resume' | null>(null);
  const { toast } = useToast();

  useEffect(() => { setForm(settings); setHomeFaqs(settings.home_faqs); }, [settings]);

  const set = (k: keyof SiteSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const upload = (field: 'profile_image' | 'linkedin_banner_url' | 'resume_url') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(field === 'profile_image' ? 'profile' : field === 'linkedin_banner_url' ? 'banner' : 'resume');
    try {
      const url = field === 'resume_url' ? await adminUpload(file, 'resume') : await adminUpload(file);
      setForm((f) => ({ ...f, [field]: url }));
      toast({ title: field === 'resume_url' ? 'Resume uploaded' : 'Image uploaded', description: 'Save changes to publish it.' });
    } catch (err: unknown) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : field === 'resume_url' ? 'Could not upload resume.' : 'Could not upload photo.', variant: 'destructive' });
    } finally {
      setUploading(null);
      e.target.value = '';
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { name, badge, tagline, intro, github_url, linkedin_url, linkedin_banner_url, profile_image, resume_url, home_contact_heading, home_contact_description } = form;
      const home_faqs = homeFaqs.filter((item) => item.question.trim() || item.answer.trim());
      await adminCall({ action: 'settings_update', settings: { name, badge, tagline, intro, github_url, linkedin_url, linkedin_banner_url, profile_image, resume_url, home_faqs, home_faqs_heading: form.home_faqs_heading, home_faqs_title: form.home_faqs_title, home_contact_heading, home_contact_description } });
      await reload();
      toast({ title: 'Site profile saved', description: 'The homepage and profile page now use these values.' });
    } catch (err: unknown) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'Could not save homepage settings.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="animate-spin text-primary" />
      </div>
    );
  }

  if (error) return <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">Could not load saved profile content: {error}</div>;

  return (
    <form onSubmit={save} className="admin-settings-form glass-card p-5 sm:p-7">
      <header className="admin-form-heading">
        <div><p className="eyebrow">Homepage editor</p><h2>Update your public homepage</h2></div>
        <p>Changes publish to the portfolio after you save.</p>
      </header>
      <section className="admin-form-section" aria-labelledby="admin-home-profile-title">
        <div className="admin-form-section__heading"><h3 id="admin-home-profile-title">Profile and hero</h3><p>Set the identity, headline, and profile links visitors see first.</p></div>
        <div className="admin-home-media-grid">
          <div className="flex items-center gap-4 rounded-xl border border-border p-4">
            <img src={form.profile_image || '/daniyal-profile-320.webp'} alt="Profile preview" className="h-20 w-20 rounded-full object-cover border border-border" />
            <div className="space-y-2">
              <p className="text-sm font-medium">Portfolio portrait</p>
              <label className="inline-flex">
                <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="hidden" onChange={upload('profile_image')} disabled={uploading !== null} />
                <span className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-border text-xs cursor-pointer hover:bg-secondary">
                  {uploading === 'profile' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload size={14} />} Choose portrait
                </span>
              </label>
              {form.profile_image && <button type="button" className="block text-xs text-muted-foreground underline" onClick={() => setForm({ ...form, profile_image: null })}>Use default portrait</button>}
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-border">
            <img src={form.linkedin_banner_url || '/daniyal-linkedin-banner.jpg'} alt="LinkedIn banner preview" className="h-24 w-full object-cover" />
            <div className="flex items-center justify-between gap-3 p-3">
              <p className="text-sm font-medium">LinkedIn profile banner</p>
              <label className="inline-flex">
                <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="hidden" onChange={upload('linkedin_banner_url')} disabled={uploading !== null} />
                <span className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-border text-xs cursor-pointer hover:bg-secondary">
                  {uploading === 'banner' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload size={14} />} Change banner
                </span>
              </label>
            </div>
          </div>
        </div>
        <div className="admin-form-grid">
      <label className="space-y-1 text-sm">
        <FieldLabel label="Public display name *" description="Your name as it appears in the homepage hero, navigation, and footer." />
        <Input value={form.name} onChange={set('name')} required />
      </label>
      <label className="space-y-1 text-sm">
        <FieldLabel label="Role badge" description="Short role text shown beside or above your name, such as MERN Stack Developer." />
        <Input value={form.badge} onChange={set('badge')} />
      </label>
      <label className="space-y-1 text-sm sm:col-span-2">
        <FieldLabel label="Hero tagline" description="The prominent headline on the homepage. Keep it brief enough to fit on a few lines." />
        <Input value={form.tagline} onChange={set('tagline')} />
      </label>
      <label className="space-y-1 text-sm sm:col-span-2">
        <FieldLabel label="Homepage introduction" description="A short introduction shown under your hero headline. This is separate from your longer About page story." />
        <Textarea rows={4} value={form.intro} onChange={set('intro')} />
      </label>
      <label className="space-y-1 text-sm">
        <FieldLabel label="GitHub profile URL" description="Public URL to your GitHub profile. Used by profile and contact links." />
        <Input value={form.github_url} onChange={set('github_url')} />
      </label>
      <label className="space-y-1 text-sm">
        <FieldLabel label="LinkedIn profile URL" description="Public URL to your LinkedIn profile. Leave blank to hide LinkedIn links." />
        <Input value={form.linkedin_url} onChange={set('linkedin_url')} />
      </label>
        </div>
      </section>
      <section className="admin-form-section" aria-labelledby="admin-home-resume-title">
        <div className="admin-form-section__heading"><h3 id="admin-home-resume-title">Resume / CV</h3><p>Upload a PDF to replace the file visitors download from the homepage.</p></div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4">
          <a href={form.resume_url || '/Daniyal_Asif_CV.pdf'} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary underline underline-offset-4">View current resume</a>
          <label className="inline-flex">
            <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={upload('resume_url')} disabled={uploading !== null} />
            <span className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs cursor-pointer hover:bg-secondary">
              {uploading === 'resume' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload size={14} />} Upload new PDF
            </span>
          </label>
          {form.resume_url !== '/Daniyal_Asif_CV.pdf' && <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setForm((current) => ({ ...current, resume_url: '/Daniyal_Asif_CV.pdf' }))}>Use bundled resume</button>}
          <p className="w-full text-xs text-muted-foreground">PDF only, up to 10 MB. Save Homepage after uploading to publish the new download link.</p>
        </div>
      </section>
      <section className="admin-form-section" aria-labelledby="admin-home-contact-title">
        <div className="admin-form-section__heading"><h3 id="admin-home-contact-title">Homepage contact callout</h3><p>Edit the heading and supporting text above your contact links.</p></div>
        <div className="admin-form-grid">
          <label className="space-y-1 text-sm sm:col-span-2"><FieldLabel label="Contact section heading" description="The large call-to-action heading shown near the bottom of the homepage." /><Textarea rows={2} value={form.home_contact_heading} onChange={set('home_contact_heading')} maxLength={200} /></label>
          <label className="space-y-1 text-sm sm:col-span-2"><FieldLabel label="Contact section description" description="Supporting sentence under the contact heading. Explain the kinds of work or collaboration you welcome." /><Textarea rows={3} value={form.home_contact_description} onChange={set('home_contact_description')} maxLength={600} /></label>
        </div>
      </section>
      <section className="admin-form-section" aria-labelledby="admin-home-faq-title">
      <div className="space-y-3 text-sm sm:col-span-2">
        <p className="font-medium" id="admin-home-faq-title">Home page FAQs <span className="font-normal text-muted-foreground">(leave the list empty to hide the section)</span> <FieldHelp label="Homepage FAQs" description="These questions belong only to the homepage. Project FAQs are edited inside each project's detail editor." /></p>
        <label className="space-y-1 text-sm"><FieldLabel label="FAQ eyebrow" description="Small label above the FAQ heading, for example Common Questions." /><Input placeholder="Small heading" value={form.home_faqs_heading} onChange={set('home_faqs_heading')} /></label>
        <label className="space-y-1 text-sm"><FieldLabel label="FAQ section title" description="Main heading displayed above the homepage FAQ list." /><Input placeholder="Section title" value={form.home_faqs_title} onChange={set('home_faqs_title')} /></label>
        {homeFaqs.map((faq, index) => (
          <div key={index} className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[1fr_1.5fr_auto]">
            <label className="space-y-1 text-sm"><FieldLabel label={`Question ${index + 1}`} description="Write the question visitors will see in the homepage FAQ section." /><Input aria-label={`FAQ ${index + 1} question`} placeholder="Question" value={faq.question} onChange={(e) => setHomeFaqs((items) => items.map((item, i) => i === index ? { ...item, question: e.target.value } : item))} /></label>
            <label className="space-y-1 text-sm"><FieldLabel label={`Answer ${index + 1}`} description="Answer this homepage question clearly. Leave both question and answer blank to omit this item when saving." /><Textarea aria-label={`FAQ ${index + 1} answer`} placeholder="Answer" rows={2} value={faq.answer} onChange={(e) => setHomeFaqs((items) => items.map((item, i) => i === index ? { ...item, answer: e.target.value } : item))} /></label>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove FAQ ${index + 1}`} onClick={() => setHomeFaqs((items) => items.filter((_, i) => i !== index))}><Trash2 size={16} /></Button>
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => setHomeFaqs((items) => [...items, { question: '', answer: '' }])}><Plus size={16} className="mr-2" /> Add FAQ</Button>
      </div>
      </section>
      <div className="admin-form-submit"><Button type="submit" disabled={saving || uploading !== null}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Homepage'}
      </Button></div>
    </form>
  );
};

export default AdminHome;
