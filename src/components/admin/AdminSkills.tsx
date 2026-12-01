import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { adminCall } from '@/lib/adminApi';
import { FieldLabel } from '@/components/admin/FieldHelp';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { getPresetSkillCategory, SKILL_CATEGORY_PRESETS, SKILL_NAME_PRESETS } from '@/components/admin/presets';

type Skill = {
  id: string;
  name: string;
  percentage: number;
  color: string;
  category: string;
  featured: boolean;
  sort_order: number;
};

type SkillCategory = { id: string; name: string; sort_order: number };
const empty = { name: '', percentage: 80, color: 'hsl(174 72% 56%)', category: 'Frontend', featured: false, sort_order: 0 };
const AdminSkills = () => {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [skillSearch, setSkillSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteSkillTarget, setDeleteSkillTarget] = useState<Skill | null>(null);
  const [categoryEditorOpen, setCategoryEditorOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    const [skillsResult, categoriesResult] = await Promise.all([
      supabase.from('skills').select('*').order('sort_order'),
      supabase.from('skill_categories').select('id, name, sort_order').order('sort_order'),
    ]);
    if (skillsResult.error) toast({ title: 'Could not load skills', description: skillsResult.error.message, variant: 'destructive' });
    else setSkills((skillsResult.data || []) as Skill[]);
    if (categoriesResult.error) {
      // Existing skill groups remain usable if the category migration has not reached this database yet.
      setCategories([]);
    } else setCategories((categoriesResult.data || []) as SkillCategory[]);
    setLoading(false);
  }, [toast]);

  useEffect(() => { void load(); }, [load]);

  const startNew = (category = empty.category) => {
    setEditingId(null);
    setForm({ ...empty, category, sort_order: skills.length + 1 });
    setSkillSearch('');
    setOpen(true);
  };

  const startEdit = (skill: Skill) => {
    setEditingId(skill.id);
    setForm({ name: skill.name, percentage: skill.percentage, color: skill.color, category: skill.category, featured: skill.featured, sort_order: skill.sort_order });
    setSkillSearch('');
    setOpen(true);
  };

  const saveCategory = async (event: FormEvent) => {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) return;
    setSavingCategory(true);
    try {
      const result = await adminCall({ action: 'skill_category_create', name, sort_order: categories.length * 10 + 10 }) as { category: SkillCategory };
      setCategories((items) => [...items, result.category]);
      setCategoryName('');
      setCategoryEditorOpen(false);
      toast({ title: 'Category added', description: 'Add skills to this group using its Add skill button.' });
    } catch (error) {
      toast({ title: 'Could not add category', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
    } finally {
      setSavingCategory(false);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await adminCall(editingId ? { action: 'skill_update', id: editingId, skill: form } : { action: 'skill_create', skill: form });
      toast({ title: editingId ? 'Skill updated' : 'Skill added' });
      setOpen(false);
      await load();
    } catch (error) {
      toast({ title: 'Could not save skill', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (skill: Skill) => {
    try {
      await adminCall({ action: 'skill_delete', id: skill.id });
      toast({ title: 'Skill deleted' });
      await load();
    } catch (error) {
      toast({ title: 'Could not delete skill', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
    }
  };

  const categoryNames = Array.from(new Set([
    ...categories.map((category) => category.name),
    ...skills.map((skill) => skill.category || 'Other'),
  ]));
  const orderedCategories = categoryNames.sort((a, b) => {
    const aOrder = categories.find((category) => category.name === a)?.sort_order ?? Number.MAX_SAFE_INTEGER;
    const bOrder = categories.find((category) => category.name === b)?.sort_order ?? Number.MAX_SAFE_INTEGER;
    return aOrder - bOrder || a.localeCompare(b);
  });
  const existingSkillNames = new Set(skills.filter((skill) => skill.id !== editingId).map((skill) => skill.name.toLowerCase()));
  const featuredSuggestions = ['React', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'Node.js', 'Python', 'PostgreSQL', 'Docker', 'Git', 'OpenAI API', 'Vercel AI SDK', 'Playwright'];
  const catalogSearch = skillSearch.trim().toLowerCase();
  const skillSuggestions = (catalogSearch
    ? SKILL_NAME_PRESETS
    : [...featuredSuggestions, ...SKILL_NAME_PRESETS])
    .filter((name, index, names) => names.indexOf(name) === index
      && (!existingSkillNames.has(name.toLowerCase()) || name === form.name)
      && (!catalogSearch || name.toLowerCase().includes(catalogSearch)))
    .slice(0, 12);

  return (
    <div className="admin-skills-page">
      <section className="admin-skill-toolbar" aria-label="Skill categories">
        <div><p className="eyebrow">Organize skills</p><h2>Skill categories <span>{orderedCategories.length}</span></h2><p>Categories group related skills on your public portfolio.</p></div>
        <Button type="button" onClick={() => { setCategoryEditorOpen((openState) => !openState); setOpen(false); }}><Plus size={17} className="mr-2" />Add category</Button>
      </section>

      {categoryEditorOpen && (
        <form onSubmit={saveCategory} className="admin-category-editor">
          <label className="min-w-0 flex-1 space-y-1 text-sm"><FieldLabel label="New category name" description="Create a group that appears here. It will show on the public Skills section after you add at least one skill to it." /><Input aria-label="New category name" autoFocus maxLength={80} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Backend" /></label>
          <Button type="submit" disabled={!categoryName.trim() || savingCategory}>{savingCategory ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} className="mr-2" />}Create category</Button>
          <Button type="button" variant="ghost" onClick={() => { setCategoryEditorOpen(false); setCategoryName(''); }}>Cancel</Button>
        </form>
      )}

      {open && (
        <form onSubmit={save} className="admin-skill-form glass-card">
          <header className="admin-skill-form__heading"><div><p className="eyebrow">{editingId ? 'Update an entry' : 'Add an entry'}</p><h2>{editingId ? `Edit ${form.name}` : `Add a skill to ${form.category}`}</h2></div><Button type="button" size="icon" variant="ghost" aria-label="Close skill form" onClick={() => setOpen(false)}><X size={17} /></Button></header>
          <div className="admin-skill-form__grid">
            <div className="space-y-2"><FieldLabel label="Skill name *" description="Choose a catalog suggestion or enter any language, framework, tool, or capability you use." /><Input aria-label="Skill name" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required />
              <Input aria-label="Search skill catalog" value={skillSearch} onChange={(event) => setSkillSearch(event.target.value)} placeholder="Search languages, frameworks, tools, AI…" />
              <p className="text-xs text-muted-foreground">{skillSuggestions.length ? `Suggestions${skillSearch ? ` matching “${skillSearch}”` : ''}` : 'No matching suggestions. Your custom skill name is still available above.'}</p>
              <div className="admin-preset-list admin-preset-list--catalog" aria-label="Skill catalog suggestions">
                {skillSuggestions.map((name) => <button key={name} type="button" className="admin-preset" aria-label={name} onClick={() => setForm((current) => ({ ...current, name, category: getPresetSkillCategory(name) }))}>{name}<span>{getPresetSkillCategory(name)}</span></button>)}
              </div>
            </div>
            <div className="space-y-2"><FieldLabel label="Category" description="The catalog chooses a likely category. You can change it or enter a custom group." /><Input aria-label="Category" list="admin-skill-categories" value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} placeholder="Choose or enter a category" /><datalist id="admin-skill-categories">{Array.from(new Set([...SKILL_CATEGORY_PRESETS, ...orderedCategories])).map((category) => <option value={category} key={category} />)}</datalist>
            </div>
            <label className="space-y-2 text-sm"><FieldLabel label="Accent color" description="Color used for this skill's marker. Use a CSS color, hex value, or HSL value." /><Input value={form.color} onChange={(event) => setForm((current) => ({ ...current, color: event.target.value }))} /></label>
            <label className="space-y-2 text-sm"><FieldLabel label="Display order" description="Smaller numbers display earlier within this category." /><Input type="number" value={form.sort_order} onChange={(event) => setForm((current) => ({ ...current, sort_order: Number(event.target.value) }))} /></label>
            <label className="admin-featured-toggle"><input type="checkbox" checked={form.featured} onChange={(event) => setForm((current) => ({ ...current, featured: event.target.checked }))} /><span>Show on homepage</span></label>
          </div>
          <footer className="admin-skill-form__footer"><Button type="submit" disabled={saving || !form.name.trim()}>{saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}{editingId ? 'Save skill' : 'Add skill'}</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></footer>
        </form>
      )}

      {loading ? <div className="flex justify-center py-12"><Loader2 className="animate-spin text-primary" /></div> : orderedCategories.length === 0 ? (
        <div className="admin-skills-empty"><h3>No categories yet</h3><p>Create a category first, then add skills to build your public Skills section.</p><Button type="button" variant="outline" onClick={() => setCategoryEditorOpen(true)}><Plus size={16} className="mr-2" />Create first category</Button></div>
      ) : (
        <div className="admin-skill-categories">
          {orderedCategories.map((category) => {
            const categorySkills = skills.filter((skill) => (skill.category || 'Other') === category).sort((a, b) => a.sort_order - b.sort_order);
            return <section key={category} className="admin-skill-category" aria-label={`${category} skills`}>
              <header className="admin-skill-category__heading"><div><h3>{category}</h3><p>{categorySkills.length} {categorySkills.length === 1 ? 'skill' : 'skills'}</p></div><Button type="button" size="sm" variant="outline" onClick={() => { setCategoryEditorOpen(false); startNew(category); }}><Plus size={15} className="mr-1" />Add skill</Button></header>
              {categorySkills.length ? <div className="admin-skill-list">{categorySkills.map((skill) => <article key={skill.id} className="admin-skill-card"><span className="admin-skill-card__swatch" style={{ background: skill.color }} /><div className="admin-skill-card__copy"><strong>{skill.name}</strong><span>Order {skill.sort_order}{skill.featured ? ' · On homepage' : ''}</span></div><Button type="button" size="icon" variant="outline" onClick={() => startEdit(skill)} aria-label={`Edit ${skill.name}`}><Pencil size={15} /></Button><Button type="button" size="icon" variant="destructive" onClick={() => setDeleteSkillTarget(skill)} aria-label={`Delete ${skill.name}`}><Trash2 size={15} /></Button></article>)}</div> : <p className="admin-skill-category__empty">No skills in this category yet. Use <strong>Add skill</strong> to add the first one.</p>}
            </section>;
          })}
        </div>
      )}
      <AlertDialog
        open={deleteSkillTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteSkillTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete skill?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteSkillTarget
                ? `"${deleteSkillTarget.name}" will be removed from the portfolio. This cannot be undone.`
                : "This skill will be removed. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteSkillTarget) void remove(deleteSkillTarget);
                setDeleteSkillTarget(null);
              }}
            >
              Delete skill
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminSkills;
