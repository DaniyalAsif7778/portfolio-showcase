import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldLabel } from '@/components/admin/FieldHelp';
import { useToast } from '@/hooks/use-toast';
import { useSiteSettings, type SocialProfile } from '@/hooks/useSiteSettings';
import { adminCall } from '@/lib/adminApi';

const createProfile = (): SocialProfile => ({
  id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `profile-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  platform: '',
  name: '',
  url: '',
  description: '',
  image_url: '',
});

const AdminProfiles = () => {
  const { settings, loading, error, reload } = useSiteSettings();
  const [profiles, setProfiles] = useState<SocialProfile[]>(settings.social_profiles);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => setProfiles(settings.social_profiles), [settings.social_profiles]);

  const updateProfile = (id: string, field: keyof SocialProfile, value: string) => {
    setProfiles((items) => items.map((item) => item.id === id ? { ...item, [field]: value } : item));
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = profiles.map((profile) => ({
      ...profile,
      platform: profile.platform.trim(),
      name: profile.name.trim(),
      url: profile.url.trim(),
      description: profile.description.trim(),
      image_url: profile.image_url.trim(),
    })).filter((profile) => profile.platform || profile.name || profile.url || profile.description || profile.image_url);

    for (const profile of cleaned) {
      if (!profile.platform || !profile.name || !profile.url) {
        toast({ title: 'Complete each profile', description: 'Platform, display name, and profile URL are required.', variant: 'destructive' });
        return;
      }
      try {
        const url = new URL(profile.url);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid protocol');
        if (profile.image_url) {
          const imageUrl = new URL(profile.image_url);
          if (!['http:', 'https:'].includes(imageUrl.protocol)) throw new Error('Invalid image URL');
        }
      } catch {
        toast({ title: 'Check profile links', description: 'Profile and image links must be valid HTTP or HTTPS URLs.', variant: 'destructive' });
        return;
      }
    }

    setSaving(true);
    try {
      await adminCall({ action: 'settings_update', settings: { ...settings, social_profiles: cleaned } });
      await reload();
      toast({ title: 'Profiles saved', description: 'Your public Profiles page has been updated.' });
    } catch (saveError) {
      toast({ title: 'Could not save profiles', description: saveError instanceof Error ? saveError.message : 'Please try again.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-primary" /></div>;
  if (error) return <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">Could not load profile content: {error}</div>;

  return (
    <form onSubmit={save} className="admin-settings-form glass-card space-y-6 p-5 sm:p-7">
      <header className="admin-form-heading">
        <div><p className="eyebrow">Profiles page</p><h2>Manage additional profiles</h2></div>
        <p>GitHub and LinkedIn stay connected to your homepage settings. Add other public profiles here.</p>
      </header>

      {profiles.length === 0 && <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">No additional profiles yet. Add one to show it on your public Profiles page.</p>}

      <div className="space-y-4">
        {profiles.map((profile, index) => (
          <section key={profile.id} className="rounded-xl border border-border p-4 sm:p-5" aria-labelledby={`admin-social-profile-${profile.id}`}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 id={`admin-social-profile-${profile.id}`} className="font-semibold">Profile {index + 1}</h3>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove profile ${index + 1}`} onClick={() => setProfiles((items) => items.filter((item) => item.id !== profile.id))}><Trash2 size={16} /></Button>
            </div>
            <div className="admin-form-grid">
              <label className="space-y-1 text-sm"><FieldLabel label="Platform *" description="For example: Behance, Instagram, or a personal site." /><Input value={profile.platform} onChange={(event) => updateProfile(profile.id, 'platform', event.target.value)} maxLength={60} placeholder="Behance" /></label>
              <label className="space-y-1 text-sm"><FieldLabel label="Display name *" description="The name visitors will see on the card." /><Input value={profile.name} onChange={(event) => updateProfile(profile.id, 'name', event.target.value)} maxLength={100} placeholder="Daniyal Asif" /></label>
              <label className="space-y-1 text-sm sm:col-span-2"><FieldLabel label="Profile URL *" description="Public link opened by the profile card." /><Input type="url" value={profile.url} onChange={(event) => updateProfile(profile.id, 'url', event.target.value)} maxLength={500} placeholder="https://example.com/your-profile" /></label>
              <label className="space-y-1 text-sm sm:col-span-2"><FieldLabel label="Short description" description="A brief, current explanation of what visitors can find there." /><Textarea value={profile.description} onChange={(event) => updateProfile(profile.id, 'description', event.target.value)} maxLength={300} rows={2} placeholder="Selected design work and experiments." /></label>
              <label className="space-y-1 text-sm sm:col-span-2"><FieldLabel label="Image URL (optional)" description="A public HTTPS image URL for this profile card. Leave blank for a platform icon." /><Input type="url" value={profile.image_url} onChange={(event) => updateProfile(profile.id, 'image_url', event.target.value)} maxLength={1000} placeholder="https://example.com/profile-image.jpg" /></label>
            </div>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" onClick={() => setProfiles((items) => [...items, createProfile()])} disabled={profiles.length >= 20}><Plus size={16} className="mr-2" />Add profile</Button>
        <Button type="submit" disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Save profiles</Button>
      </div>
      <p className="text-xs text-muted-foreground">Up to 20 profiles. Removing a profile takes it off the public page after saving.</p>
    </form>
  );
};

export default AdminProfiles;
