import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, Zap, FileText, CloudUpload, Trash2, RefreshCw, Layers, Plus, Award,
  CheckCircle2, Users, Check, ChevronDown, ChevronUp, ArrowUp, ArrowDown, Play,
  Eye, Search, AlertCircle, X, HelpCircle, Image as ImageIcon, Paperclip, ListChecks, Settings2, SlidersHorizontal
} from 'lucide-react';
import type { Course, DatabaseUser, Lesson, QuizQuestion } from '../../services/db';
import type { UserSessionData } from '../../services/auth';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { CourseCard, CourseBannerHeader } from '../courses/CourseCard';
import { skillsService,type Skill } from '../../services/skills';
import { courseSurveyService,type CourseSurvey,type SurveyQuestion } from '../../services/courseSurveys';
import { LoadingModal } from '../LoadingModal';
import type { CourseVisibility } from '../../services/courseVisibility';
import { CourseCreatorPreview } from './CourseCreatorPreview';

export interface ContentCreatorViewProps {
  userSession?: UserSessionData;
  editingCourseId: string | null;
  initialTab?: TabId;
  courses: Course[];
  users: DatabaseUser[];
  assignedUserEmails: string[];
  setAssignedUserEmails: React.Dispatch<React.SetStateAction<string[]>>;
  assignmentDueDate: string;
  setAssignmentDueDate: React.Dispatch<React.SetStateAction<string>>;
  courseForm: {
    title: string;
    organizationCode?: 'KA' | 'KC';
    organizationAudience?: 'KA' | 'KC' | 'shared';
    category: string;
    code: string;
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    description: string;
    imgBg: string;
    imageUrl?: string;
    trainer?: string;
    creatorId?: string;
    attachments?: { name: string; url: string; size: number }[];
    contentType?: 'course' | 'document';
    requiresCertification?: boolean;
    documentContent?: string;
    acknowledgmentText?: string;
    skillIds?: string[];
  };
  setCourseForm: React.Dispatch<React.SetStateAction<any>>;
  courseLessons: Omit<Lesson, 'id'>[];
  setCourseLessons: React.Dispatch<React.SetStateAction<any[]>>;
  courseQuiz: QuizQuestion[];
  setCourseQuiz: React.Dispatch<React.SetStateAction<QuizQuestion[]>>;
  courseModules: { id: string; title: string }[];
  setCourseModules: React.Dispatch<React.SetStateAction<{ id: string; title: string }[]>>;
  handleSaveCourse: (e: React.FormEvent, survey?: CourseSurvey, visibility?: CourseVisibility) => Promise<void>;
  resetCourseFormState: () => void;
  onOpenInventoryModal: () => void;
  addQuizQuestionField: () => void;
  removeQuizQuestionField: (idx: number) => void;
  showToast: (msg: string) => void;
}

type TabId = 'details' | 'content' | 'access' | 'review';
const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'details', label: 'Info', icon: <Settings2 size={14} /> },
  { id: 'content', label: 'Lessons', icon: <Layers size={14} /> },
  { id: 'access', label: 'Assign', icon: <Paperclip size={14} /> },
  { id: 'review', label: 'Review', icon: <ListChecks size={14} /> }
];

const BG_PRESETS = [
  { label: 'Ocean Blue', value: '#e0f2fe', gradient: 'linear-gradient(135deg, #0284c7, #0369a1)' },
  { label: 'Koruna Berry', value: '#fdf2f8', gradient: 'linear-gradient(135deg, #a31555, #7a0f40)' },
  { label: 'Emerald Mint', value: '#ecfdf5', gradient: 'linear-gradient(135deg, #059669, #047857)' },
  { label: 'Amber Gold', value: '#fffbe6', gradient: 'linear-gradient(135deg, #d97706, #b45309)' },
  { label: 'Slate Executive', value: '#f1f5f9', gradient: 'linear-gradient(135deg, #334155, #1e293b)' },
  { label: 'Royal Violet', value: '#fae8ff', gradient: 'linear-gradient(135deg, #7e22ce, #6b21a8)' }
];

const CATEGORIES = ['Onboarding', 'Mortgage', 'Loan Processing', 'Lending', 'Operations', 'AI', 'Compliance', 'Leadership', 'Company Policy'];

const getQType = (q: QuizQuestion): 'multiple_choice' | 'true_false' | 'short_answer' =>
  (q.type as any) ||
  (q.options?.length === 2 && q.options[0]?.toLowerCase() === 'true'
    ? 'true_false'
    : !q.options || q.options.length === 0 || q.answerText
      ? 'short_answer'
      : 'multiple_choice');

const getFileBadge = (filename: string) => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return { label: 'PDF', bg: '#ffe4e6', color: '#e11d48' };
  if (['doc', 'docx'].includes(ext)) return { label: 'DOC', bg: '#dbeafe', color: '#2563eb' };
  if (['xls', 'xlsx', 'csv'].includes(ext)) return { label: 'XLS', bg: '#dcfce7', color: '#16a34a' };
  if (['mp4', 'mov', 'webm', 'avi'].includes(ext)) return { label: 'VID', bg: '#f3e8ff', color: '#9333ea' };
  if (['zip', 'rar', '7z'].includes(ext)) return { label: 'ZIP', bg: '#fef3c7', color: '#d97706' };
  return { label: (ext || 'file').slice(0, 4).toUpperCase(), bg: '#f1f5f9', color: '#475569' };
};

const getInitials = (name: string) => {
  if (!name) return '??';
  const p = name.trim().split(' ');
  return (p.length >= 2 ? `${p[0][0]}${p[1][0]}` : name.substring(0, 2)).toUpperCase();
};

const AVATARS = ['#0284c7', '#a31555', '#059669', '#d97706', '#7e22ce', '#2563eb'];
const avatarColor = (name: string) => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATARS[Math.abs(h) % AVATARS.length];
};

const getEmbedUrl = (url: string) => {
  if (url.includes('youtube.com/watch?v=')) return `https://www.youtube.com/embed/${url.split('v=')[1]?.split('&')[0]}?autoplay=1`;
  if (url.includes('youtu.be/')) return `https://www.youtube.com/embed/${url.split('youtu.be/')[1]?.split('?')[0]}?autoplay=1`;
  if (url.includes('vimeo.com/')) return `https://player.vimeo.com/video/${url.split('vimeo.com/')[1]?.split('?')[0]}?autoplay=1`;
  return url;
};

export const ContentCreatorView: React.FC<ContentCreatorViewProps> = ({
  userSession, editingCourseId, initialTab = 'details', courses, users, assignedUserEmails, setAssignedUserEmails,
  assignmentDueDate, setAssignmentDueDate,
  courseForm, setCourseForm, courseLessons, setCourseLessons, courseQuiz, setCourseQuiz,
  courseModules, setCourseModules, handleSaveCourse, resetCourseFormState, onOpenInventoryModal,
  addQuizQuestionField, removeQuizQuestionField, showToast
}) => {
  const [tab, setTab] = useState<TabId>('details');
  useEffect(() => { setTab(initialTab); }, [editingCourseId, initialTab]);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saveInProgress = useRef(false);
  const draftCourseId = useRef(`c-${crypto.randomUUID()}`);
  const [visibilityAll, setVisibilityAll] = useState(true);
  const [visibilityDepartments, setVisibilityDepartments] = useState<string[]>([]);
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [draftVisibilityAll, setDraftVisibilityAll] = useState(true);
  const [draftVisibilityDepartments, setDraftVisibilityDepartments] = useState<string[]>([]);
  const [availableDepartments, setAvailableDepartments] = useState<{ id: string; name: string }[]>([]);
  const [visibilityLoading, setVisibilityLoading] = useState(true);
  const [visibilityError, setVisibilityError] = useState('');
  useEffect(() => {
    let active = true;
    const load = async () => {
      setVisibilityLoading(true);
      setVisibilityError('');
      try {
        if (!isSupabaseConfigured()) throw new Error('Connect Supabase to configure course visibility.');
        const departments = await supabase.from('departments').select('id,name').order('name');
        if (departments.error) throw departments.error;
        let all = true;
        let ids: string[] = [];
        if (editingCourseId) {
          const [course, links] = await Promise.all([
            supabase.from('courses').select('all_departments').eq('id', editingCourseId).single(),
            supabase.from('course_departments').select('department_id').eq('course_id', editingCourseId)
          ]);
          if (course.error) throw course.error;
          if (links.error) throw links.error;
          all = course.data.all_departments;
          ids = (links.data || []).map(row => row.department_id);
        }
        if (active) { setAvailableDepartments(departments.data || []); setVisibilityAll(all); setVisibilityDepartments(ids); }
      } catch (error) {
        if (active) setVisibilityError(`Unable to load department visibility: ${error instanceof Error ? error.message : 'Check the database migration and try again.'}`);
      } finally { if (active) setVisibilityLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [editingCourseId]);
  const publishDialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (confirmPublish) publishDialogRef.current?.showModal();
    else publishDialogRef.current?.close();
  }, [confirmPublish]);

  const requestPublish = (event: React.FormEvent) => {
    event.preventDefault();
    if (saveInProgress.current || isUploading || isCardImageUploading) return;
    if (courseForm.contentType !== 'document' && (visibilityLoading || visibilityError || (!visibilityAll && !visibilityDepartments.length))) {
      showToast(visibilityError || (visibilityLoading ? 'Department visibility is still loading.' : 'Select at least one department.'));
      setTab('access');
      return;
    }
    if (!courseForm.title.trim() || !courseForm.code.trim()) {
      showToast('Course Title and Course Code are required.');
      setTab('details');
      return;
    }
    if (assignedUserEmails.length > 0 && !assignmentDueDate) {
      showToast('Please choose an assignment deadline before publishing.');
      setTab('access');
      return;
    }
    setConfirmPublish(true);
  };

  const confirmSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setConfirmPublish(false);
    setIsSaving(true);
    try {
      await handleSaveCourse(event,survey, courseForm.contentType === 'document' ? undefined : { allDepartments: visibilityAll, departmentIds: visibilityDepartments, draftCourseId: draftCourseId.current });
      draftCourseId.current = `c-${crypto.randomUUID()}`;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to finish saving the course. Please review and try again.');
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };
  const [isCardImageUploading, setIsCardImageUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [roleFilters, setRoleFilters] = useState<string[]>([]);
  const [showAssignmentFilters,setShowAssignmentFilters] = useState(false);
  const [assignTab, setAssignTab] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [expanded, setExpanded] = useState<Record<number, boolean>>({ 0: true });
  const [videoModal, setVideoModal] = useState<string | null>(null);
  const [docPreview, setDocPreview] = useState(false);
  const [showCoursePreview, setShowCoursePreview] = useState(false);
  const [quizTest, setQuizTest] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [customCategories,setCustomCategories] = useState<string[]>([]);
  const [newCategory,setNewCategory] = useState('');
  const [addingCategory,setAddingCategory] = useState(false);
  const [showCategoryModal,setShowCategoryModal] = useState(false);
  const [savingCategory,setSavingCategory] = useState(false);
  const [categoryError,setCategoryError] = useState('');
  useEffect(() => {
    let active = true;
    if (isSupabaseConfigured()) void supabase.from('course_categories').select('name').order('name').then(({data,error}) => {
      if (!active) return;
      if (error) setCategoryError('Unable to load saved categories. Apply the course categories migration.');
      else setCustomCategories((data || []).map(row => row.name));
    });
    return () => { active = false; };
  },[]);
  const addCategory = async () => {
    const name = newCategory.trim();
    if (!name || name.length > 80) { setCategoryError('Enter a category name (up to 80 characters).'); return; }
    const existing = [...CATEGORIES,...customCategories,...courses.map(course => course.category)].find(value => value?.toLowerCase() === name.toLowerCase());
    if (existing) { setCourseForm((current:any) => ({...current,category:existing})); setNewCategory(''); setAddingCategory(false); setCategoryError(''); return; }
    if (!isSupabaseConfigured()) { setCategoryError('Connect Supabase to save categories.'); return; }
    setSavingCategory(true); setCategoryError('');
    try {
      const {error} = await supabase.from('course_categories').insert({name});
      if (error) throw error;
      setCustomCategories(current => [...current,name]); setCourseForm((current:any) => ({...current,category:name})); setNewCategory(''); setAddingCategory(false);
    } catch (error) { setCategoryError(error instanceof Error ? error.message : 'Unable to save this category.'); }
    finally { setSavingCategory(false); }
  };
  const [survey,setSurvey] = useState<CourseSurvey>({ enabled:false,requiredForCertificate:false,allowSkip:true,anonymous:false,questions:[] });
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number | string>>({});
  const cardImageRef = useRef<HTMLInputElement>(null);
  const [skillSearch,setSkillSearch] = useState('');
  const [skills,setSkills] = useState<Skill[]>([]);
  const [skillsError,setSkillsError] = useState('');
  const [skillsLoading,setSkillsLoading] = useState(true);
  const [skillsRetry,setSkillsRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setSkillsLoading(true);
    skillsService.catalogue().then(rows => { if (active) { setSkills(rows); setSkillsError(''); } })
      .catch(reason => { if (active) setSkillsError(reason instanceof Error ? reason.message : 'Unable to load skills.'); })
      .finally(() => { if (active) setSkillsLoading(false); });
    return () => { active = false; };
  },[userSession?.id,skillsRetry]);
  useEffect(() => {
    let active = true;
    if (!editingCourseId) { setSurvey({ enabled:false,requiredForCertificate:false,allowSkip:true,anonymous:false,questions:[] }); return; }
    courseSurveyService.load(editingCourseId).then(value => { if (active) setSurvey(value); })
      .catch(reason => { if (active) showToast(reason instanceof Error ? reason.message : 'Unable to load the course survey.'); });
    return () => { active = false; };
  },[editingCourseId]);

  const isDocument = courseForm.contentType === 'document';
  const canReassignCreator = userSession?.role === 'admin' || userSession?.role === 'super_admin';
  const eligibleCreators = users.filter(user => user.role === 'trainer' || user.id === userSession?.id);
  const selectedCreator = eligibleCreators.find(user => user.id === courseForm.creatorId) ||
    eligibleCreators.find(user => user.id === userSession?.id);
  const patch = (p: Record<string, any>) => setCourseForm((prev: any) => ({ ...prev, ...p }));
  const currentOrganizationCode = courseForm.organizationCode || userSession?.organizationCode || 'KA';
  const currentOrganizationName = currentOrganizationCode === 'KC' ? 'KC Training' : 'Koruna Academy';
  const selectedSkillIds = courseForm.skillIds || [];
  const visibleSkills = skills.filter(skill => (!skill.archived || selectedSkillIds.includes(skill.id)) && skill.name.toLowerCase().includes(skillSearch.trim().toLowerCase()));
  const toggleCourseSkill = (id: string,checked: boolean) => {
    patch({ skillIds: checked ? [...selectedSkillIds,id] : selectedSkillIds.filter(skillId => skillId !== id) });
    setCourseLessons(previous => previous.map(lesson => {
      const links: string[] = lesson.skillIds ?? selectedSkillIds;
      return { ...lesson,skillIds: checked ? [...new Set([...links,id])] : links.filter(skillId => skillId !== id) };
    }));
  };

  useEffect(() => {
    if (!editingCourseId && !courseForm.trainer && userSession?.name) patch({ trainer: userSession.name });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingCourseId, courseForm.trainer, userSession?.name]);

  /* ---------- Uploads ---------- */
  const handleCardImageUpload = async (file: File) => {
    if (!file || !file.type.startsWith('image/')) return showToast('Please select a valid image file (PNG, JPG, WebP).');
    setIsCardImageUploading(true);
    try {
      if (isSupabaseConfigured()) {
        const ext = file.name.split('.').pop() || 'png';
        const path = `${currentOrganizationCode}/course-card-images/card-img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${ext}`;
        const { error } = await supabase.storage.from('course-documents').upload(path, file, { cacheControl: '3600', upsert: true });
        if (!error) {
          const { data } = await supabase.storage.from('course-documents').createSignedUrl(path,3600);
          if (data?.signedUrl) {
            patch({ imageUrl: data.signedUrl });
            showToast('Cover image uploaded.');
            setIsCardImageUploading(false);
            return;
          }
        }
      }
      const reader = new FileReader();
      reader.onload = () => { patch({ imageUrl: reader.result as string }); showToast('Cover image loaded.'); setIsCardImageUploading(false); };
      reader.onerror = () => { showToast('Failed to read image file.'); setIsCardImageUploading(false); };
      reader.readAsDataURL(file);
    } catch (err: any) {
      showToast(err.message || 'Error uploading cover image.');
      setIsCardImageUploading(false);
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      const uploaded = await Promise.all(
        Array.from(files).map(async (file) => {
          if (isSupabaseConfigured()) {
            const path = `${currentOrganizationCode}/course-attachments/${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${file.name.split('.').pop()}`;
            const { error } = await supabase.storage.from('course-documents').upload(path, file, { cacheControl: '3600', upsert: false });
            if (error) throw new Error(`Upload failed for ${file.name}: ${error.message}`);
            const { data,error: signedError } = await supabase.storage.from('course-documents').createSignedUrl(path,3600);
            if (signedError || !data?.signedUrl) throw new Error(`Unable to create a secure download link for ${file.name}.`);
            return { name: file.name, url: data.signedUrl, size: file.size };
          }
          return new Promise<{ name: string; url: string; size: number }>((resolve, reject) => {
            const r = new FileReader();
            r.onloadend = () => resolve({ name: file.name, url: r.result as string, size: file.size });
            r.onerror = () => reject(new Error('Failed to read file'));
            r.readAsDataURL(file);
          });
        })
      );
      setCourseForm((prev: any) => ({ ...prev, attachments: [...(prev.attachments || []), ...uploaded] }));
      showToast(`Uploaded ${uploaded.length} file(s).`);
    } catch (err: any) {
      alert(err.message || 'An error occurred during file upload.');
    } finally {
      setIsUploading(false);
    }
  };

  const removeAttachment = (i: number) =>
    setCourseForm((prev: any) => ({ ...prev, attachments: (prev.attachments || []).filter((_: any, x: number) => x !== i) }));

  /* ---------- Lessons / modules ---------- */
  const updateLesson = (idx: number, key: string, value: any) =>
    setCourseLessons((prev) => { const c = [...prev]; c[idx] = { ...c[idx], [key]: value }; return c; });

  const addLesson = (m: { id: string; title: string }, count: number) => {
    const idx = courseLessons.length;
    setCourseLessons((prev) => [...prev, { title: `Lesson ${count + 1}: New lesson`, content: '', moduleId: m.id, moduleTitle: m.title }]);
    setExpanded((prev) => ({ ...prev, [idx]: true }));
  };

  const addModule = () => {
    const n = courseModules.length + 1;
    const id = `m${Date.now()}`;
    const title = `Module ${n}: New topic`;
    setCourseModules((prev) => [...prev, { id, title }]);
    setExpanded((prev) => ({ ...prev, [courseLessons.length]: true }));
    setCourseLessons((prev) => [...prev, { title: `Lesson 1: Introduction to Module ${n}`, content: '', moduleId: id, moduleTitle: title }]);
    showToast(`Created Module ${n}`);
  };

  const moveLesson = (index: number, dir: 'up' | 'down') => {
    const to = dir === 'up' ? index - 1 : index + 1;
    if (to < 0 || to >= courseLessons.length) return;
    const next = [...courseLessons];
    const [moved] = next.splice(index, 1);
    next.splice(to, 0, moved);
    setCourseLessons(next);
    setExpanded((prev) => {
      const s: Record<number, boolean> = {};
      Object.keys(prev).forEach((k) => {
        const i = Number(k);
        if (i === index) s[to] = prev[index];
        else if (i === to) s[index] = prev[to];
        else s[i] = prev[i];
      });
      return s;
    });
  };

  /* ---------- Quiz ---------- */
  const updateQuiz = (i: number, p: Partial<QuizQuestion>) =>
    setCourseQuiz((prev) => { const c = [...prev]; c[i] = { ...c[i], ...p }; return c; });

  const updateQuizType = (i: number, type: 'multiple_choice' | 'true_false' | 'short_answer') =>
    updateQuiz(i, {
      type,
      options: type === 'true_false' ? ['True', 'False'] : type === 'short_answer' ? [] : courseQuiz[i].options?.length === 4 ? courseQuiz[i].options : ['', '', '', ''],
      correctAnswer: 0,
      answerText: courseQuiz[i].answerText || ''
    } as any);

  const updateQuizOption = (qi: number, oi: number, text: string) => {
    const opts = [...(courseQuiz[qi].options || [])];
    opts[oi] = text;
    updateQuiz(qi, { options: opts });
  };

  /* ---------- Readiness ---------- */
  const readiness = useMemo(() => {
    const titleOk = !!courseForm.title.trim() && !!courseForm.code.trim();
    const descOk = !!courseForm.description.trim();
    let contentOk: boolean, assessOk: boolean;
    if (isDocument) {
      contentOk = !!(courseForm.documentContent || '').trim();
      assessOk = !!(courseForm.acknowledgmentText || '').trim();
    } else {
      contentOk = courseLessons.length > 0 && courseLessons.every((l) => l.title.trim() && l.content.trim());
      const valid = courseQuiz.filter((q) => q.question.trim());
      assessOk = valid.length === 0 || valid.every((q) => q.options.some((o) => o.trim()) || getQType(q) === 'short_answer');
    }
    const items: { id: string; label: string; ok: boolean; tab: TabId }[] = [
      { id: 'details', label: 'Title & code', ok: titleOk, tab: 'details' },
      { id: 'desc', label: 'Description', ok: descOk, tab: 'details' },
      { id: 'content', label: isDocument ? 'Document body' : 'Lessons & modules', ok: contentOk, tab: 'content' },
      { id: 'assess', label: isDocument ? 'Acknowledgment statement' : courseQuiz.length ? 'Knowledge check quiz' : 'Quiz (optional)', ok: assessOk, tab: 'content' },
      { id: 'access', label: 'Assigned accounts', ok: assignedUserEmails.length > 0, tab: 'access' },
      { id: 'deadline', label: 'Assignment deadline', ok: assignedUserEmails.length === 0 || !!assignmentDueDate, tab: 'access' }
    ];
    const completed = items.filter((i) => i.ok).length;
    return { items, completed, total: items.length, percent: Math.round((completed / items.length) * 100) };
  }, [courseForm, isDocument, courseLessons, courseQuiz, assignedUserEmails, assignmentDueDate]);

  const tabDone = (id: TabId) =>
    id === 'details' ? !!courseForm.title.trim() && !!courseForm.code.trim()
      : id === 'content' ? (isDocument ? !!(courseForm.documentContent || '').trim() : courseLessons.length > 0)
        : id === 'access' ? assignedUserEmails.length > 0
          : readiness.percent === 100;

  /* ---------- Assignable profile accounts ---------- */
  const employees = useMemo(() => users.filter((u) => Boolean(u.email)), [users]);
  const scopedEmployees = useMemo(() => {
    if (isDocument) return employees;
    if (visibilityLoading || visibilityError) return [];
    if (visibilityAll) return employees;
    const allowedDepartments = new Set(availableDepartments
      .filter(department => visibilityDepartments.includes(department.id))
      .map(department => department.name.trim().toLowerCase()));
    return employees.filter(employee => allowedDepartments.has((employee.department || '').trim().toLowerCase()));
  }, [employees, isDocument, visibilityAll, visibilityLoading, visibilityError, availableDepartments, visibilityDepartments]);
  const scopedEmails = useMemo(() => new Set(scopedEmployees.map(employee => employee.email)), [scopedEmployees]);
  const outOfScopeAssignments = useMemo(() => isDocument || visibilityAll || visibilityLoading || visibilityError ? [] : employees.filter(employee =>
    assignedUserEmails.includes(employee.email) && !scopedEmails.has(employee.email)), [isDocument, visibilityAll, visibilityLoading, visibilityError, employees, assignedUserEmails, scopedEmails]);
  const assignedCount = useMemo(() => {
    return assignedUserEmails.filter((email) => scopedEmails.has(email)).length;
  }, [scopedEmails, assignedUserEmails]);

  const filtered = useMemo(() => {
    const q = employeeSearch.toLowerCase();
    return scopedEmployees.filter((e) => {
      const match = e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q);
      const role = !roleFilters.length || roleFilters.includes(e.role);
      const on = assignedUserEmails.includes(e.email);
      return match && role && (assignTab === 'all' || (assignTab === 'assigned' ? on : !on));
    });
  }, [scopedEmployees, employeeSearch, roleFilters, assignTab, assignedUserEmails]);

  const selectFiltered = () => { const em = filtered.map((e) => e.email); setAssignedUserEmails((p) => Array.from(new Set([...p, ...em]))); };
  const clearFiltered = () => { const em = new Set(filtered.map((e) => e.email)); setAssignedUserEmails((p) => p.filter((e) => !em.has(e))); };
  const allShownSelected = filtered.length > 0 && filtered.every(employee => assignedUserEmails.includes(employee.email));

  const previewCourse: Course = useMemo(() => ({
    id: editingCourseId || 'preview-id',
    title: courseForm.title.trim() || (isDocument ? 'Untitled Document' : 'Untitled Course'),
    code: courseForm.code.trim() || (isDocument ? 'DOC-000' : 'CRS-101'),
    category: courseForm.category || 'General',
    rating: 5.0,
    level: courseForm.level || 'Beginner',
    description: courseForm.description.trim() || 'No description provided.',
    imgBg: courseForm.imgBg || '#e0f2fe',
    imageUrl: courseForm.imageUrl || undefined,
    attachments: courseForm.attachments || [],
    contentType: courseForm.contentType || 'course',
    requiresCertification: courseForm.requiresCertification !== false,
    documentContent: courseForm.documentContent || '',
    acknowledgmentText: courseForm.acknowledgmentText || '',
    lessons: isDocument ? [{id:'preview-document',title:courseForm.title,content:courseForm.documentContent || courseForm.description || '',moduleId:'m1',moduleTitle:'Document'}] : courseLessons.map((lesson,index) => ({...lesson,id:(lesson as Lesson).id || `preview-lesson-${index}`,moduleTitle:courseModules.find(module => module.id === lesson.moduleId)?.title || lesson.moduleTitle || 'Introduction'})),
    quiz: isDocument ? [] : courseQuiz
  }), [courseForm, courseLessons, courseQuiz, courseModules, editingCourseId, isDocument]);

  const attachments = courseForm.attachments || [];

  /* ---------- Render ---------- */
  return (
    <div className="cc">
      <style>{CSS}</style>

      <form id="trainer-course-form" onSubmit={requestPublish} inert={isSaving}>
        <header className="cc-bar">
          <div className="cc-bar-main">
            <div className="cc-bar-title">
              <span className="cc-bar-icon">{isDocument ? <FileText size={18} /> : <BookOpen size={18} />}</span>
            <div className="cc-bar-text">
              <span>{editingCourseId ? 'Editing' : 'Draft'}</span>
              <strong>{courseForm.title.trim() || (isDocument ? 'New document' : 'New course')}</strong>
              <span>{editingCourseId ? 'Editing' : 'Draft'} · {isDocument ? 'Policy acknowledgment' : 'Interactive course'}</span>
            </div>
            </div>

          <nav className="cc-tabs" role="tablist">
            {TABS.map((t, index) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
                className={`cc-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
                <span className="cc-tab-step">{tabDone(t.id) && t.id !== 'review' ? <Check size={13} /> : index + 1}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </nav>

          <div className="cc-bar-actions">
            <div className="cc-meter" title="Publish readiness">
              <div className="cc-meter-track"><div style={{ width: `${readiness.percent}%` }} className={readiness.percent === 100 ? 'full' : ''} /></div>
              <span>{readiness.percent}% ready</span>
            </div>
            <button type="button" className="cc-btn ghost" onClick={onOpenInventoryModal} title={`Course inventory (${courses.length})`}>
              <BookOpen size={14} /> Library
            </button>
            {editingCourseId && <button type="button" className="cc-btn" onClick={resetCourseFormState}>Cancel</button>}
            </div>
          </div>
        </header>

        {/* ===== DETAILS ===== */}
        {tab === 'details' && (
          <div className="cc-grid-main">
            <section className="cc-card">
              <div className="cc-tip-trigger-row">
                <button type="button" className="cc-btn ghost" onClick={() => setShowTips((value) => !value)}>
                  <HelpCircle size={14} /> {showTips ? 'Hide creation tips' : 'Show creation tips'}
                </button>
              </div>
              {showTips && (
                <section className="cc-tips-card">
                  <div className="cc-card-h between">
                    <span><HelpCircle size={14} /> Content creation tips</span>
                    <em className="cc-tag">Guide</em>
                  </div>
                  <div className="cc-tips-grid">
                    <div className="cc-tip">
                      <span>1</span>
                      <div>
                        <strong>Start with a clear outcome</strong>
                        <p>Write what the learner should know, do, or acknowledge after completing this content.</p>
                      </div>
                    </div>
                    <div className="cc-tip">
                      <span>2</span>
                      <div>
                        <strong>Keep lessons focused</strong>
                        <p>Use short modules with one topic each, then attach reference files only when they support the lesson.</p>
                      </div>
                    </div>
                    <div className="cc-tip">
                      <span>3</span>
                      <div>
                        <strong>Add checks only when useful</strong>
                        <p>Use quiz questions for courses, or an acknowledgment statement for policy documents.</p>
                      </div>
                    </div>
                    <div className="cc-tip">
                      <span>4</span>
                      <div>
                        <strong>Assign the right accounts</strong>
                        <p>Select the target accounts and set a realistic deadline before publishing.</p>
                      </div>
                    </div>
                  </div>
                </section>
              )}
              <div className="cc-seg" role="radiogroup" aria-label="Content format">
                <button type="button" className={!isDocument ? 'on' : ''} onClick={() => patch({ contentType: 'course' })}>
                  <BookOpen size={14} /> Interactive course
                </button>
                <button type="button" className={isDocument ? 'on' : ''} onClick={() => patch({ contentType: 'document' })}>
                  <FileText size={14} /> Policy & document
                </button>
              </div>

              {userSession?.role === 'super_admin' && <label className="cc-f span2">
                <span>Content owner organisation</span>
                <select className="cc-in" value={currentOrganizationCode} onChange={event => patch({ organizationCode: event.target.value, organizationAudience: event.target.value })}>
                  <option value="KA">Koruna Academy</option><option value="KC">KC Training</option>
                </select>
              </label>}
              <label className="cc-f span2">
                <span>Organisation access</span>
                <select className="cc-in" value={courseForm.organizationAudience || currentOrganizationCode} onChange={event => patch({ organizationAudience: event.target.value })}>
                  <option value={currentOrganizationCode}>{currentOrganizationName} only</option>
                  <option value="shared">Shared with KA and KC</option>
                </select>
                <small>Shared content keeps its creating organisation but is visible to employees in both organisations.</small>
              </label>

              <div className="cc-fields">
                <label className="cc-f span2">
                  <span>{isDocument ? 'Document title' : 'Course title'} *</span>
                  <input className="cc-in" required value={courseForm.title} onChange={(e) => patch({ title: e.target.value })}
                    placeholder={isDocument ? '2026 Employee Remote Work Policy' : 'Mortgage Origination Fundamentals'} />
                </label>
                <label className="cc-f">
                  <span>{isDocument ? 'Document code' : 'Course code'} *</span>
                  <input className="cc-in" required value={courseForm.code} onChange={(e) => patch({ code: e.target.value })}
                    placeholder={isDocument ? 'DOC-POL-2026' : 'MORT-101'} />
                </label>
                <div className="cc-f">
                  <span>Category</span>
                  <button type="button" className="cc-in" style={{textAlign:'left',cursor:'pointer'}} onClick={() => setShowCategoryModal(true)}>{courseForm.category || 'Select category'} <ChevronDown size={14} style={{float:'right'}}/></button>
                </div>
                {showCategoryModal && <div className="cc-filter-modal" role="dialog" aria-modal="true" aria-labelledby="cc-category-title" onClick={() => { if (!savingCategory) setShowCategoryModal(false); }} onKeyDown={event => { if (event.key === 'Escape' && !savingCategory) setShowCategoryModal(false); }}><div className="cc-filter-modal-box" onClick={event => event.stopPropagation()}>
                  <div className="cc-filter-modal-head"><div><h3 id="cc-category-title">Select category</h3><p>Choose a category for this course or add a new one.</p></div><button type="button" className="cc-btn sm ghost" aria-label="Close category selection" disabled={savingCategory} onClick={() => setShowCategoryModal(false)}><X size={16}/></button></div>
                  <div className="cc-filter-group"><strong>Categories</strong><div className="cc-filter-chips" style={{maxHeight:'240px',overflowY:'auto'}}>{Array.from(new Set([...CATEGORIES,...customCategories,...courses.map(course => course.category),courseForm.category].filter(Boolean))).map(category => <button type="button" key={category} className={courseForm.category === category ? 'selected' : ''} aria-pressed={courseForm.category === category} onClick={() => patch({category})}>{category === 'AI' ? 'AI / Technology' : category}</button>)}</div></div>
                  {!addingCategory ? <div><button type="button" className="cc-btn sm" onClick={() => setAddingCategory(true)}><Plus size={13}/> Add category</button></div> : <div className="cc-row"><input className="cc-in grow" aria-label="New category name" maxLength={80} value={newCategory} onChange={event => setNewCategory(event.target.value)} placeholder="New category name"/><button type="button" className="cc-btn sm primary" disabled={savingCategory} onClick={() => void addCategory()}>{savingCategory ? 'Saving…' : 'Save'}</button><button type="button" className="cc-btn sm" disabled={savingCategory} onClick={() => { setAddingCategory(false);setCategoryError(''); }}>Cancel</button></div>}
                  {categoryError && <small role="alert" style={{color:'#b42318'}}>{categoryError}</small>}
                  <div className="cc-filter-modal-actions"><span/><button type="button" className="cc-btn primary" disabled={savingCategory} onClick={() => setShowCategoryModal(false)}>Done</button></div>
                </div></div>}
                <label className="cc-f">
                  <span>Level</span>
                  <select className="cc-in" value={courseForm.level} onChange={(e) => patch({ level: e.target.value as any })}>
                    <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                  </select>
                </label>
                <label className="cc-f">
                  <span>Course creator</span>
                  {editingCourseId && !canReassignCreator ? <div className="cc-in" style={{ display: 'flex', alignItems: 'center', background: '#f8fafc', color: '#475569' }}>
                    {selectedCreator?.name || courseForm.trainer || 'Original creator'}
                  </div> : <select className="cc-in" value={courseForm.creatorId || userSession?.id || ''}
                    onChange={event => {
                      const creator = eligibleCreators.find(user => user.id === event.target.value);
                      patch({ creatorId: event.target.value, trainer: creator?.name || courseForm.trainer });
                    }}>
                    {eligibleCreators.map(user => <option key={user.id} value={user.id}>{user.name}{user.id === userSession?.id ? ' (You)' : ''}</option>)}
                  </select>}
                  <small className="cc-muted">{editingCourseId && !canReassignCreator ? 'Only an administrator can change the creator and certificate signatory.' : 'The selected creator owns this course and signs its certificates.'}</small>
                </label>
                <label className="cc-f span2">
                  <span>Description & learning objectives</span>
                  <textarea className="cc-in" rows={3} value={courseForm.description} onChange={(e) => patch({ description: e.target.value })}
                    placeholder={isDocument ? 'Brief overview of what this policy covers...' : 'What learners will be able to do after this course...'} />
                </label>
              </div>

              <label className="cc-switch">
                <input type="checkbox" checked={courseForm.requiresCertification !== false}
                  onChange={(e) => patch({ requiresCertification: e.target.checked })} />
                <Award size={15} />
                <span>Issue certificate on completion</span>
              </label>
            </section>

            {!isDocument && <section className="cc-card cc-skills-card" aria-labelledby="course-skills-title">
              <div className="cc-skills-heading">
                <div className="cc-skills-icon"><Award size={21}/></div>
                <div><h3 id="course-skills-title">Skills taught by this course</h3><p>Choose the skills learners will build along the way.</p></div>
                <span className="cc-skills-count" aria-live="polite">{selectedSkillIds.length} selected</span>
              </div>
              {skillsLoading && <p role="status">Loading skill catalogue…</p>}
              {skillsError && <p role="alert">{skillsError} <button type="button" className="cc-btn sm" onClick={() => setSkillsRetry(n => n+1)}>Retry</button></p>}
              <div className="cc-skills-controls">
              <div className="cc-f"><span id="course-skills-select-label">Course skills</span>
              <input type="search" className="cc-in" aria-label="Search course skills" placeholder="Search skills..." value={skillSearch} onChange={event => setSkillSearch(event.target.value)} />
                <div className="cc-skills-options" role="group" aria-label="Skills taught by this course">
                {visibleSkills.map(skill => <label className={`skill-choice${selectedSkillIds.includes(skill.id) ? ' is-selected' : ''}`} key={skill.id}>
                <input type="checkbox" checked={selectedSkillIds.includes(skill.id)} onChange={e => toggleCourseSkill(skill.id,e.target.checked)}/>
                <span>{skill.name}{skill.archived ? ' (archived)' : ''}</span>
              </label>)}
                {skillsLoading && <p className="cc-muted">Loading skills...</p>}
                {!skillsLoading && !skillsError && !visibleSkills.length && <p className="cc-muted">{skillSearch.trim() ? 'No matching skills. Try another search.' : 'No skills available.'}</p>}
                </div>
              </div>
              </div>
              <p className="cc-skills-hint">Select one or more skills taught by this course.</p>
              {selectedSkillIds.length > 0 && <ul className="cc-skills-chips" aria-label="Selected skills">
                {selectedSkillIds.map(id => <li key={id}><span>{skills.find(skill => skill.id === id)?.name || 'Selected skill'}</span><button type="button" aria-label={`Remove ${skills.find(skill => skill.id === id)?.name || 'skill'}`} onClick={() => toggleCourseSkill(id, false)}><X size={13}/></button></li>)}
              </ul>}
              <div className="cc-skills-note"><BookOpen size={16}/><p>All lessons contribute by default. Adjust skills in the <strong>Lessons</strong> tab. Each linked lesson carries equal weight across courses teaching that skill.</p></div>
              {!skillsLoading && !skillsError && skills.every(s => s.archived) && <p className="cc-muted">An admin needs to create skills in Admin Suite → Skills Catalogue first.</p>}
            </section>}

            <section className="cc-card">
              <div className="cc-card-h between">
                <span><Paperclip size={14} /> Attachments</span>
                <em className="cc-tag">{attachments.length} file{attachments.length === 1 ? '' : 's'}</em>
              </div>
              <div className="cc-drop file">
                <input type="file" multiple disabled={isUploading} onChange={(e) => handleFileUpload(e.target.files)} />
                {isUploading ? <RefreshCw size={18} className="cc-spin" /> : <CloudUpload size={18} />}
                <div>
                  <strong>{isUploading ? 'Uploading...' : 'Drop files or browse'}</strong>
                  <span>PDF, MP4, DOCX, XLSX, ZIP</span>
                </div>
              </div>
              {attachments.length === 0 ? (
                <p className="cc-muted cc-note">No reference files yet. Handbooks and guides are optional.</p>
              ) : (
                <ul className="cc-files">
                  {attachments.map((f, i) => {
                    const b = getFileBadge(f.name);
                    return (
                      <li key={i}>
                        <span className="cc-ft" style={{ background: b.bg, color: b.color }}>{b.label}</span>
                        <div><strong title={f.name}>{f.name}</strong><span>{(f.size / 1024).toFixed(1)} KB</span></div>
                        {f.url && <a href={f.url} target="_blank" rel="noreferrer" className="cc-ico" title="Open"><Eye size={13} /></a>}
                        <button type="button" className="cc-ico danger" onClick={() => removeAttachment(i)} title="Remove"><Trash2 size={13} /></button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <aside className="cc-card cc-side">
              <div className="cc-card-h"><ImageIcon size={14} /> Card cover</div>
              <input ref={cardImageRef} type="file" accept="image/*" hidden
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleCardImageUpload(f); e.target.value = ''; }} />

              {courseForm.imageUrl ? (
                <div className="cc-cover">
                  <img src={courseForm.imageUrl} alt="Course cover" />
                  <div className="cc-cover-actions">
                    <button type="button" className="cc-btn sm" onClick={() => cardImageRef.current?.click()}><CloudUpload size={13} /> Change</button>
                    <button type="button" className="cc-btn sm danger" onClick={() => patch({ imageUrl: '' })}><Trash2 size={13} /></button>
                  </div>
                </div>
              ) : (
                <>
                  <div className={`cc-drop ${isDragging ? 'drag' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files?.[0]; if (f) handleCardImageUpload(f); }}
                    onClick={() => cardImageRef.current?.click()}>
                    <CloudUpload size={18} />
                    <div>
                      <strong>{isCardImageUploading ? 'Processing...' : 'Drop an image or click to upload'}</strong>
                      <span>16:9 recommended · PNG, JPG, WebP</span>
                    </div>
                  </div>
                  <div className="cc-chips">
                    {BG_PRESETS.map((p) => (
                      <button key={p.value} type="button" title={p.label} style={{ background: p.gradient }}
                        className={`cc-chip ${courseForm.imgBg === p.value ? 'on' : ''}`} onClick={() => patch({ imgBg: p.value })}>
                        {courseForm.imgBg === p.value && <Check size={12} />}
                      </button>
                    ))}
                  </div>
                  <label className="cc-color-field">
                    <span>Custom color</span>
                    <input
                      type="color"
                      value={/^#[0-9a-f]{6}$/i.test(courseForm.imgBg || '') ? courseForm.imgBg : '#0284c7'}
                      onChange={(e) => patch({ imgBg: e.target.value })}
                      aria-label="Choose generated cover color"
                    />
                  </label>
                  <CourseBannerHeader
                    course={{
                      title: courseForm.title || (isDocument ? 'Document title' : 'Course title'), category: courseForm.category || 'Mortgage',
                      code: courseForm.code || 'CRS-101', imgBg: courseForm.imgBg, contentType: courseForm.contentType
                    }}
                    height="96px" borderRadius="10px" />
                </>
              )}
              <label className="cc-f">
                <span>Or paste image URL</span>
                <input type="url" className="cc-in" placeholder="https://example.com/banner.jpg"
                  value={courseForm.imageUrl || ''} onChange={(e) => patch({ imageUrl: e.target.value })} />
              </label>
            </aside>
          </div>
        )}

        {/* ===== CONTENT ===== */}
        {tab === 'content' && (isDocument ? (
          <section className="cc-card">
            <div className="cc-card-h between">
              <span><FileText size={14} /> Document body *</span>
              <button type="button" className="cc-btn sm" onClick={() => setDocPreview(!docPreview)}>
                <Eye size={13} /> {docPreview ? 'Edit' : 'Reader preview'}
              </button>
            </div>
            {docPreview ? (
              <div className="cc-reader">{courseForm.documentContent || <span className="cc-muted">No document body entered yet.</span>}</div>
            ) : (
              <textarea className="cc-in" rows={14} value={courseForm.documentContent || ''}
                onChange={(e) => patch({ documentContent: e.target.value })}
                placeholder="Type or paste the complete policy text, guidelines, or procedure..." />
            )}
            <label className="cc-f">
              <span>Acknowledgment statement *</span>
              <input className="cc-in" value={courseForm.acknowledgmentText || ''} onChange={(e) => patch({ acknowledgmentText: e.target.value })}
                placeholder="I have read, understood, and agree to the policies outlined in this document." />
              <em>Employees tick this box to confirm.</em>
            </label>
          </section>
        ) : (
          <div className="cc-stack">
            <div className="cc-card-h between cc-plain">
              <span><Layers size={14} /> {courseModules.length} {courseModules.length === 1 ? 'module' : 'modules'} · {courseLessons.length} lessons</span>
              <button type="button" className="cc-btn primary sm" onClick={addModule}><Plus size={13} /> Add module</button>
            </div>

            {courseModules.map((m, mIdx) => {
              const modLessons = courseLessons.filter((l) => l.moduleId === m.id || (!l.moduleId && mIdx === 0));
              return (
                <section key={m.id} className="cc-card cc-module">
                  <div className="cc-module-h">
                    <span className="cc-badge">M{mIdx + 1}</span>
                    <input className="cc-in cc-title-in" value={m.title} placeholder="Module title"
                      onChange={(e) => {
                        const t = e.target.value;
                        setCourseModules((p) => p.map((i) => (i.id === m.id ? { ...i, title: t } : i)));
                        setCourseLessons((p) => p.map((l) => (l.moduleId === m.id ? { ...l, moduleTitle: t } : l)));
                      }} />
                    <span className="cc-count">{modLessons.length}</span>
                    <button type="button" className="cc-btn sm" onClick={() => addLesson(m, modLessons.length)}><Plus size={13} /> Lesson</button>
                    {courseModules.length > 1 && (
                      <button type="button" className="cc-ico danger" title="Delete module"
                        onClick={() => {
                          const rest = courseModules.filter((i) => i.id !== m.id);
                          setCourseLessons((p) => p.map((l) => (l.moduleId === m.id ? { ...l, moduleId: rest[0].id, moduleTitle: rest[0].title } : l)));
                          setCourseModules(rest);
                          showToast(`Deleted Module ${mIdx + 1}`);
                        }}><Trash2 size={14} /></button>
                    )}
                  </div>

                  {modLessons.length === 0 ? (
                    <button type="button" className="cc-empty" onClick={() => addLesson(m, 0)}>
                      <Plus size={14} /> Add the first lesson
                    </button>
                  ) : (
                    <div className="cc-lessons">
                      {modLessons.map((lesson, li) => {
                        const gi = courseLessons.indexOf(lesson);
                        const open = expanded[gi] ?? false;
                        return (
                          <div key={gi} className={`cc-lesson ${open ? 'open' : ''}`}>
                            <div className="cc-lesson-h" onClick={() => setExpanded((p) => ({ ...p, [gi]: !p[gi] }))}>
                              <span className="cc-badge soft">L{li + 1}</span>
                              <span className="cc-lesson-t">{lesson.title || 'Untitled lesson'}</span>
                              {lesson.videoUrl && <span className="cc-vid"><Play size={11} /> Video</span>}
                              <div className="cc-lesson-a" onClick={(e) => e.stopPropagation()}>
                                <button type="button" className="cc-ico" disabled={gi === 0} onClick={() => moveLesson(gi, 'up')} title="Move up"><ArrowUp size={13} /></button>
                                <button type="button" className="cc-ico" disabled={gi === courseLessons.length - 1} onClick={() => moveLesson(gi, 'down')} title="Move down"><ArrowDown size={13} /></button>
                                <button type="button" className="cc-ico danger" disabled={courseLessons.length === 1}
                                  onClick={() => setCourseLessons((p) => p.filter((_, x) => x !== gi))} title="Delete lesson"><Trash2 size={13} /></button>
                              </div>
                              {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </div>
                            {open && (
                              <div className="cc-lesson-b">
                                <div className="cc-fields">
                                  <label className="cc-f"><span>Lesson title</span>
                                    <input className="cc-in" value={lesson.title} onChange={(e) => updateLesson(gi, 'title', e.target.value)} />
                                  </label>
                                  <label className="cc-f"><span>Module</span>
                                    <select className="cc-in" value={lesson.moduleId || m.id}
                                      onChange={(e) => {
                                        const t = courseModules.find((i) => i.id === e.target.value);
                                        setCourseLessons((p) => {
                                          const c = [...p];
                                          c[gi] = { ...c[gi], moduleId: e.target.value, moduleTitle: t ? t.title : m.title };
                                          return c;
                                        });
                                      }}>
                                      {courseModules.map((mi, x) => <option key={mi.id} value={mi.id}>M{x + 1}: {mi.title}</option>)}
                                    </select>
                                  </label>
                                  <label className="cc-f span2">
                                    <span className="cc-between">Video URL (YouTube, Vimeo, MP4)
                                      {lesson.videoUrl && <button type="button" className="cc-link" onClick={() => setVideoModal(lesson.videoUrl || null)}><Play size={11} /> Test player</button>}
                                    </span>
                                    <input type="url" className="cc-in" value={lesson.videoUrl || ''} placeholder="https://www.youtube.com/watch?v=..."
                                      onChange={(e) => updateLesson(gi, 'videoUrl', e.target.value)} />
                                  </label>
                                  <label className="cc-f span2"><span>Reading content</span>
                                    <textarea className="cc-in" rows={4} value={lesson.content} placeholder="Reading material for this lesson..."
                                      onChange={(e) => updateLesson(gi, 'content', e.target.value)} />
                                  </label>
                                  {!!selectedSkillIds.length && <div className="cc-f span2">
                                    <span>Skills this lesson contributes to</span>
                                    <div className="skill-choice-grid">{skills.filter(s => selectedSkillIds.includes(s.id)).map(skill => <label className="skill-choice" key={skill.id}>
                                      <input type="checkbox" checked={(lesson.skillIds ?? selectedSkillIds).includes(skill.id)} onChange={e => {
                                        const links = lesson.skillIds ?? selectedSkillIds;
                                        updateLesson(gi,'skillIds',e.target.checked ? [...links,skill.id] : links.filter(id => id !== skill.id));
                                      }}/><span>{skill.name}</span>
                                    </label>)}</div>
                                    <small>Checked lessons are required training for the selected skills. Leave all unchecked if this lesson teaches none of them.</small>
                                  </div>}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}

            {/* Quiz */}
            <section className="cc-card">
              <div className="cc-card-h between">
                <span><Award size={14} /> Knowledge check <em className="cc-tag">Optional</em> <em className="cc-tag warn">{courseQuiz.length} questions</em></span>
                <div className="cc-row">
                  {courseQuiz.length > 0 && (
                    <>
                      <button type="button" className="cc-btn sm" onClick={() => setQuizTest(!quizTest)}><HelpCircle size={13} /> {quizTest ? 'Edit' : 'Test'}</button>
                      <button type="button" className="cc-btn sm danger" onClick={() => setCourseQuiz([])}><Trash2 size={13} /> Clear</button>
                    </>
                  )}
                  <button type="button" className="cc-btn sm primary" onClick={addQuizQuestionField}><Plus size={13} /> Add question</button>
                </div>
              </div>

              {courseQuiz.length === 0 ? (
                <p className="cc-muted cc-note">No quiz yet. Learners will complete the course by reviewing all lessons.</p>
              ) : quizTest ? (
                <div className="cc-stack tight">
                  {courseQuiz.map((q, qi) => {
                    const t = getQType(q);
                    const opts = t === 'true_false' ? ['True', 'False'] : q.options || [];
                    return (
                      <div key={qi} className="cc-q">
                        <div className="cc-q-t">Q{qi + 1}. {q.question || 'Untitled question'}</div>
                        {t === 'short_answer' ? (
                          <>
                            <input className="cc-in" placeholder="Type answer..." onChange={(e) => setQuizAnswers((p) => ({ ...p, [qi]: e.target.value }))} />
                            <em className="cc-muted">Expected: <strong>{q.answerText || 'None'}</strong></em>
                          </>
                        ) : (
                          <div className="cc-row wrap">
                            {opts.map((opt, oi) => {
                              const sel = quizAnswers[qi] === oi;
                              const ok = q.correctAnswer === oi;
                              return (
                                <button key={oi} type="button" className={`cc-opt ${sel ? (ok ? 'ok' : 'bad') : ''}`}
                                  onClick={() => setQuizAnswers((p) => ({ ...p, [qi]: oi }))}>
                                  <b>{String.fromCharCode(65 + oi)}</b> {opt}{sel && (ok ? ' ✓' : ' ✕')}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="cc-stack tight">
                  {courseQuiz.map((q, qi) => {
                    const t = getQType(q);
                    return (
                      <div key={qi} className="cc-q">
                        <div className="cc-row">
                          <span className="cc-badge warn">Q{qi + 1}</span>
                          <select className="cc-in cc-w-type" value={t} onChange={(e) => updateQuizType(qi, e.target.value as any)}>
                            <option value="multiple_choice">Multiple choice</option>
                            <option value="true_false">True / False</option>
                            <option value="short_answer">Short answer</option>
                          </select>
                          <input className="cc-in grow" value={q.question} placeholder="Question text..." onChange={(e) => updateQuiz(qi, { question: e.target.value })} />
                          <button type="button" className="cc-ico danger" onClick={() => removeQuizQuestionField(qi)} title="Remove question"><Trash2 size={14} /></button>
                        </div>
                        {t === 'short_answer' ? (
                          <input className="cc-in" value={q.answerText || ''} placeholder="Expected answer (e.g. Underwriting)"
                            onChange={(e) => updateQuiz(qi, { answerText: e.target.value } as any)} />
                        ) : t === 'true_false' ? (
                          <div className="cc-row">
                            <span className="cc-muted">Correct answer:</span>
                            {['True', 'False'].map((l, oi) => (
                              <button key={l} type="button" className={`cc-opt ${q.correctAnswer === oi ? 'ok' : ''}`} onClick={() => updateQuiz(qi, { correctAnswer: oi })}>{l}</button>
                            ))}
                          </div>
                        ) : (
                          <div className="cc-opts">
                            {(q.options || ['', '', '', '']).map((opt, oi) => (
                              <div key={oi} className={`cc-optrow ${q.correctAnswer === oi ? 'ok' : ''}`}>
                                <button type="button" title="Mark as correct" onClick={() => updateQuiz(qi, { correctAnswer: oi })}>{String.fromCharCode(65 + oi)}</button>
                                <input className="cc-in" value={opt} placeholder={`Option ${String.fromCharCode(65 + oi)}`} onChange={(e) => updateQuizOption(qi, oi, e.target.value)} />
                              </div>
                            ))}
                          </div>
                        )}
                        <label className="cc-f"><span>Answer explanation (optional)</span><textarea className="cc-in" rows={2} value={q.explanation || ''} placeholder="Explain why this answer is correct..." onChange={e => updateQuiz(qi, { explanation: e.target.value })}/></label>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ))}

        {/* ===== ACCESS ===== */}
        {tab === 'access' && (
          <div className="cc-grid-access">
            {!isDocument && <section className="cc-card" aria-labelledby="course-visibility-title">
              <h3 id="course-visibility-title">Course visibility</h3>
              <p className="cc-muted">Choose which departments this course is intended for. These settings are saved, but department access restrictions are not yet enforced.</p>
              {visibilityLoading ? <p>Loading departments…</p> : visibilityError ? <p role="alert">{visibilityError}</p> : <>
                <button type="button" className="cc-btn" onClick={() => { setDraftVisibilityAll(visibilityAll); setDraftVisibilityDepartments(visibilityDepartments); setShowVisibilityModal(true); }}>
                  <Users size={15}/> {visibilityAll ? 'All departments' : `${visibilityDepartments.length} department${visibilityDepartments.length === 1 ? '' : 's'} selected`} <ChevronDown size={14}/>
                </button>
                {!visibilityAll && <p className="cc-muted">{availableDepartments.filter(department => visibilityDepartments.includes(department.id)).map(department => department.name).join(', ')}</p>}
                {showVisibilityModal && <div className="cc-filter-modal" role="dialog" aria-modal="true" aria-labelledby="course-visibility-modal-title" onClick={() => setShowVisibilityModal(false)} onKeyDown={event => { if (event.key === 'Escape') setShowVisibilityModal(false); }}>
                  <div className="cc-filter-modal-box" onClick={event => event.stopPropagation()}>
                    <div className="cc-filter-modal-head"><div><h3 id="course-visibility-modal-title">Select departments</h3><p>Choose all departments or select one or more departments.</p></div><button type="button" className="cc-btn sm ghost" aria-label="Close department selection" onClick={() => setShowVisibilityModal(false)}><X size={16}/></button></div>
                    <div className="cc-filter-group"><strong>Departments</strong><div className="cc-filter-chips" style={{maxHeight: '240px', overflowY: 'auto'}}>
                      <button type="button" className={draftVisibilityAll ? 'selected' : ''} aria-pressed={draftVisibilityAll} onClick={() => setDraftVisibilityAll(true)}>All departments</button>
                      {availableDepartments.map(department => <button type="button" key={department.id} className={!draftVisibilityAll && draftVisibilityDepartments.includes(department.id) ? 'selected' : ''} aria-pressed={!draftVisibilityAll && draftVisibilityDepartments.includes(department.id)} onClick={() => { setDraftVisibilityDepartments(current => draftVisibilityAll ? [department.id] : current.includes(department.id) ? current.filter(id => id !== department.id) : [...current, department.id]); setDraftVisibilityAll(false); }}>{department.name}</button>)}
                      {!availableDepartments.length && <p className="cc-muted">No departments are available. Add a department first.</p>}
                    </div>{!draftVisibilityAll && !draftVisibilityDepartments.length && <p className="cc-muted">Select at least one department or choose all departments.</p>}</div>
                    <div className="cc-filter-modal-actions"><button type="button" className="cc-btn ghost" onClick={() => setShowVisibilityModal(false)}>Cancel</button><button type="button" className="cc-btn primary" disabled={!draftVisibilityAll && !draftVisibilityDepartments.length} onClick={() => { setVisibilityAll(draftVisibilityAll); setVisibilityDepartments(draftVisibilityDepartments); setShowVisibilityModal(false); }}>Apply selection</button></div>
                  </div>
                </div>}
              </>}
            </section>}
            <section className="cc-card cc-assign-card" aria-labelledby="assign-accounts-title">
              <div className="cc-assign-heading">
                <div className="cc-skills-icon"><Users size={21}/></div>
                <div className="cc-assign-title"><h3 id="assign-accounts-title">Assign accounts</h3><p>Choose who should complete this {isDocument ? 'document' : 'course'}.</p></div>
                <span className="cc-assign-total" aria-live="polite"><strong>{assignedCount}<span> / {scopedEmployees.length}</span></strong><span>accounts enrolled</span></span>
              </div>
              <div className="cc-assign-progress" role="progressbar" aria-label="Accounts enrolled" aria-valuemin={0} aria-valuemax={scopedEmployees.length || 1} aria-valuenow={assignedCount}><div style={{ width: `${scopedEmployees.length ? (assignedCount / scopedEmployees.length) * 100 : 0}%` }}/></div>
              {outOfScopeAssignments.length > 0 && <div className="cc-muted" role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', padding: '0.75rem', border: '1px solid #fcd34d', borderRadius: '0.75rem', background: '#fffbeb' }}>
                <span>{outOfScopeAssignments.length} existing assignment{outOfScopeAssignments.length === 1 ? ' is' : 's are'} outside the selected course visibility.</span>
                <button type="button" className="cc-btn sm" onClick={() => { const outOfScopeEmails = new Set(outOfScopeAssignments.map(employee => employee.email)); setAssignedUserEmails(current => current.filter(email => !outOfScopeEmails.has(email))); }}>Remove out-of-scope assignments</button>
              </div>}

              <div className="cc-row wrap between cc-assign-toolbar">
                <div className="cc-pills">
                  {([['all', `All ${scopedEmployees.length}`], ['assigned', `Enrolled ${assignedCount}`], ['unassigned', `Open ${scopedEmployees.length - assignedCount}`]] as const).map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={assignTab === k} className={assignTab === k ? 'on' : ''} onClick={() => setAssignTab(k)}>{l}</button>
                  ))}
                </div>
                <div className="cc-row">
                  <button type="button" className="cc-btn sm" disabled={!filtered.length} onClick={allShownSelected ? clearFiltered : selectFiltered}><Check size={14}/> {allShownSelected ? 'Deselect all shown' : 'Select all shown'}</button>
                </div>
              </div>

              <label className="cc-f cc-assign-deadline">
                <span>Assignment deadline</span>
                <input
                  type="date"
                  className="cc-in"
                  value={assignmentDueDate}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setAssignmentDueDate(e.target.value)}
                />
                <em>Assigned accounts must complete this by the selected date.</em>
              </label>

              <div className="cc-row cc-assign-filters">
                <div className="cc-search grow">
                  <Search size={14} />
                  <input className="cc-in" aria-label="Search accounts" placeholder="Search name or email" value={employeeSearch} onChange={(e) => setEmployeeSearch(e.target.value)} />
                  {employeeSearch && <button type="button" aria-label="Clear account search" onClick={() => setEmployeeSearch('')}><X size={13} /></button>}
                </div>
                <button type="button" className="cc-btn cc-filter-trigger" onClick={() => setShowAssignmentFilters(true)}><SlidersHorizontal size={15}/> Filter accounts{roleFilters.length > 0 && <span>{roleFilters.length}</span>}</button>
              </div>

              {showAssignmentFilters && <div className="cc-filter-modal" role="dialog" aria-modal="true" aria-labelledby="assignment-filter-title" onClick={() => setShowAssignmentFilters(false)}><div className="cc-filter-modal-box" onClick={event => event.stopPropagation()}>
                <div className="cc-filter-modal-head"><div><h3 id="assignment-filter-title">Filter accounts</h3><p>Choose one or more roles within the selected course departments.</p></div><button type="button" className="cc-btn sm ghost" aria-label="Close filters" onClick={() => setShowAssignmentFilters(false)}><X size={16}/></button></div>
                <div className="cc-filter-group"><strong>Role</strong><div className="cc-filter-chips">{([['employee','Employee'],['team_leader','Team Leader'],['trainer','Trainer'],['admin','Admin']] as const).map(([value,label]) => <button type="button" key={value} className={roleFilters.includes(value) ? 'selected' : ''} aria-pressed={roleFilters.includes(value)} onClick={() => setRoleFilters(current => current.includes(value) ? current.filter(item => item !== value) : [...current,value])}>{label}</button>)}</div></div>
                <div className="cc-filter-modal-actions"><button type="button" className="cc-btn ghost" onClick={() => setRoleFilters([])}>Clear filters</button><button type="button" className="cc-btn primary" onClick={() => setShowAssignmentFilters(false)}>Show accounts</button></div>
              </div></div>}

              <div className="cc-assign-list-label"><span>Accounts{!isDocument && !visibilityAll && !visibilityLoading && !visibilityError ? ` · ${availableDepartments.filter(department => visibilityDepartments.includes(department.id)).map(department => department.name).join(', ')}` : ''}</span><span aria-live="polite">{filtered.length} shown</span></div>
              <div className="cc-people">
                {visibilityLoading && !isDocument ? <p className="cc-muted">Loading course visibility before showing accounts…</p> : visibilityError && !isDocument ? <p className="cc-muted" role="alert">Resolve the course visibility error before assigning accounts.</p> : null}
                {filtered.map((emp) => {
                  const on = assignedUserEmails.includes(emp.email);
                  return (
                    <label key={emp.email} className={`cc-person ${on ? 'on' : ''}`}>
                      <input type="checkbox" checked={on}
                        onChange={(e) => setAssignedUserEmails((p) => (e.target.checked ? [...p, emp.email] : p.filter((x) => x !== emp.email)))} />
                      <span className="cc-av" style={{ background: avatarColor(emp.name) }}>{getInitials(emp.name)}</span>
                      <div><strong title={emp.name}>{emp.name}</strong><span title={emp.email}>{emp.email}</span><small>{[emp.department,emp.role === 'team_leader' ? 'Team Leader' : emp.role?.replace('_',' ')].filter(Boolean).join(' · ')}</small></div>
                    </label>
                  );
                })}
                {filtered.length === 0 && (!visibilityLoading || isDocument) && (!visibilityError || isDocument) && (
                  <div className="cc-empty-box">
                    <Users size={20} />
                    <span>No accounts match these filters.</span>
                    <button type="button" className="cc-btn sm" onClick={() => { setEmployeeSearch(''); setRoleFilters([]); setAssignTab('all'); }}>Reset filters</button>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ===== REVIEW ===== */}
        {tab === 'review' && (
          <div className="cc-review-page">
            <section className="cc-review-summary" aria-label="Publish summary">
              <div className="cc-review-stat">
                <span className="cc-review-stat-ico"><FileText size={16} /></span>
                <div>
                  <span>Format</span>
                  <strong>{isDocument ? 'Document' : 'Course'}</strong>
                </div>
              </div>
              <div className="cc-review-stat">
                <span className="cc-review-stat-ico"><Users size={16} /></span>
                <div>
                  <span>Assigned</span>
                  <strong>{assignedUserEmails.length} account{assignedUserEmails.length === 1 ? '' : 's'}</strong>
                </div>
              </div>
              <div className="cc-review-stat">
                <span className="cc-review-stat-ico"><Award size={16} /></span>
                <div>
                  <span>{isDocument ? 'Acknowledgment' : 'Quiz'}</span>
                  <strong>{isDocument ? (courseForm.acknowledgmentText ? 'Ready' : 'Missing') : `${courseQuiz.filter((q) => q.question.trim()).length} question${courseQuiz.filter((q) => q.question.trim()).length === 1 ? '' : 's'}`}</strong>
                </div>
              </div>
              <div className="cc-review-stat">
                <span className="cc-review-stat-ico"><CheckCircle2 size={16} /></span>
                <div>
                  <span>Readiness</span>
                  <strong>{readiness.percent}%</strong>
                </div>
              </div>
            </section>

              {!isDocument && <section className="cc-card cc-review-card">
                <div className="cc-card-h between"><span><ListChecks size={15}/> Completion feedback survey</span><label className="cc-survey-toggle"><span>{survey.enabled ? 'Enabled' : 'Disabled'}</span><input type="checkbox" role="switch" aria-label="Enable completion feedback survey" checked={survey.enabled} onChange={event => setSurvey(current => ({ ...current,enabled:event.target.checked }))}/><span className="cc-survey-toggle-track" aria-hidden="true"/></label></div>
                {survey.enabled && <div className="cc-stack" style={{ gap: '0.7rem' }}>
                  <div className="cc-survey-settings">
                    <label className="cc-survey-option"><input type="checkbox" checked={survey.allowSkip && !survey.requiredForCertificate} disabled={survey.requiredForCertificate} onChange={event => setSurvey(current => ({ ...current,allowSkip:event.target.checked }))}/><span><strong>Allow learners to skip this survey</strong><small>{survey.requiredForCertificate ? 'Unavailable while feedback is required for the certificate.' : 'Show a Skip for now button after course completion.'}</small></span></label>
                    <label className="cc-survey-option"><input type="checkbox" checked={survey.requiredForCertificate} onChange={event => setSurvey(current => ({ ...current,requiredForCertificate:event.target.checked,allowSkip:event.target.checked ? false : current.allowSkip }))}/><span><strong>Require before showing certificate</strong><small>The certificate stays locked until feedback is submitted.</small></span></label>
                    <p>Learners choose whether to submit their feedback anonymously.</p>
                  </div>
                  {survey.questions.map(question => <div className="cc-lesson-row" key={question.id}><input className="cc-in" value={question.question} placeholder="Survey question" onChange={event => setSurvey(current => ({ ...current,questions:current.questions.map(item => item.id===question.id ? {...item,question:event.target.value}:item) }))}/><select className="cc-in" value={question.kind} onChange={event => setSurvey(current => ({ ...current,questions:current.questions.map(item => item.id===question.id ? {...item,kind:event.target.value as SurveyQuestion['kind'],options:event.target.value==='choice'?item.options:[]}:item) }))}><option value="rating">Rating (1–5)</option><option value="choice">Multiple choice</option><option value="text">Written feedback</option></select>{question.kind==='choice' && <input className="cc-in" value={question.options.join(', ')} placeholder="Options, separated by commas" onChange={event => setSurvey(current => ({ ...current,questions:current.questions.map(item => item.id===question.id ? {...item,options:event.target.value.split(',').map(value => value.trim()).filter(Boolean)}:item) }))}/>}<button type="button" className="cc-btn sm" onClick={() => setSurvey(current => ({ ...current,questions:current.questions.filter(item => item.id!==question.id) }))}>Remove</button></div>)}
                  <button type="button" className="cc-btn sm" onClick={() => setSurvey(current => ({ ...current,questions:[...current.questions,{id:crypto.randomUUID(),question:'',kind:'rating',options:[],required:true}] }))}><Plus size={14}/> Add question</button>
                </div>}
              </section>}

            <div className="cc-grid-review">
              <section className="cc-card cc-review-card">
                <div className="cc-review-card-head">
                  <div>
                    <span className="cc-eyebrow">Publish controls</span>
                    <h3>Final checklist</h3>
                  </div>
                  <span className={`cc-review-score ${readiness.percent === 100 ? 'ready' : ''}`}>
                    {readiness.completed}/{readiness.total}
                  </span>
                </div>

                <div className="cc-review-progress" aria-hidden="true">
                  <div style={{ width: `${readiness.percent}%` }} />
                </div>

                <ul className="cc-check">
                  {readiness.items.map((it) => (
                    <li key={it.id} className={it.ok ? 'ok' : ''}>
                      <span className="cc-check-icon">
                        {it.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                      </span>
                      <span>{it.label}</span>
                      {!it.ok && <button type="button" className="cc-link" onClick={() => setTab(it.tab)}>Fix</button>}
                    </li>
                  ))}
                </ul>

                <div className="cc-review-actions">
                  {editingCourseId && <button type="button" className="cc-btn grow" onClick={resetCourseFormState}>Cancel edit</button>}
                  <button type="submit" disabled={isUploading || isCardImageUploading || isSaving} className="cc-btn primary publish grow">
                    {editingCourseId ? <Check size={14} /> : <Zap size={14} />} {editingCourseId ? 'Save changes' : 'Publish'}
                  </button>
                </div>
              </section>

              <section className="cc-card cc-review-card cc-preview-card">
                <div className="cc-review-card-head">
                  <div>
                    <span className="cc-eyebrow">Learner catalog</span>
                    <h3>Card preview</h3>
                  </div>
                  <Eye size={17} />
                </div>
                <div className="cc-preview-shell">
                  <CourseCard course={previewCourse} variant="trainer" actionLabel="Preview Course" onActionClick={() => setShowCoursePreview(true)} />
                </div>
              </section>
            </div>
          </div>
        )}

      </form>

      {showCoursePreview && <CourseCreatorPreview course={previewCourse} userSession={userSession} onClose={() => setShowCoursePreview(false)}/>}

      <dialog ref={publishDialogRef} className="cc-publish-dialog" aria-labelledby="cc-publish-title" aria-describedby="cc-publish-description" onCancel={() => setConfirmPublish(false)}>
        <form onSubmit={confirmSave}>
          <span className="cc-publish-icon"><CloudUpload size={25} /></span>
          <h2 id="cc-publish-title">{editingCourseId ? 'Save changes?' : 'Publish this course?'}</h2>
          <p id="cc-publish-description">
            {editingCourseId ? 'Save your updates to' : 'You are about to publish'} <strong>{courseForm.title}</strong>.
            {assignedUserEmails.length > 0
              ? ` ${assignedUserEmails.length} learner${assignedUserEmails.length === 1 ? '' : 's'} will be assigned with a deadline of ${assignmentDueDate}.`
              : ' No learners are selected for assignment.'}
          </p>
          <div className="cc-publish-actions">
            <button type="button" autoFocus className="cc-btn" onClick={() => setConfirmPublish(false)}>Keep editing</button>
            <button type="submit" className="cc-btn primary publish">{editingCourseId ? 'Save changes' : 'Publish course'}</button>
          </div>
        </form>
      </dialog>
      {isSaving && <LoadingModal organizationCode={userSession?.organizationCode} variant="modal" message="Saving course and learner assignments. Please wait..." />}

      {videoModal && (
        <div className="cc-modal" onClick={() => setVideoModal(null)}>
          <div className="cc-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="cc-modal-h">
              <span><Play size={13} /> Video preview</span>
              <button type="button" onClick={() => setVideoModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="cc-ratio">
              <iframe src={getEmbedUrl(videoModal)} title="Lesson video" allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const CSS = `
.cc-publish-dialog{position:fixed;inset:0;margin:auto;width:calc(100% - 2rem);max-width:460px;height:fit-content;border:1px solid #e5e7eb;border-radius:18px;padding:28px;color:#111827;box-shadow:0 24px 70px #0f172a33}
.cc-publish-dialog::backdrop{background:rgba(15,23,42,.6);backdrop-filter:blur(4px)}
.cc-publish-icon{display:inline-flex;padding:12px;border-radius:14px;background:#fdf2f8;color:#AF1F60}
.cc-publish-dialog h2{font-size:21px;margin:18px 0 10px}
.cc-publish-dialog p{font-size:14px;line-height:1.65;color:#6b7280;overflow-wrap:anywhere}
.cc-publish-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:10px;margin-top:24px}
.cc{--p:#AF1F60;--p-dark:#97184f;--ps:#fdf2f8;--ln:#e5e7eb;--ink:#111827;--mu:#6b7280;--good:#16a34a;--warn:#d97706;
  font-family:Inter,system-ui,-apple-system,sans-serif;font-size:14px;color:var(--ink);padding-bottom:3rem}
.cc *{box-sizing:border-box}
.cc button{font-family:inherit;cursor:pointer}
.cc button:disabled{opacity:.4;cursor:not-allowed}
.cc :focus-visible{outline:2px solid var(--p);outline-offset:1px}

/* toolbar */
.cc-bar{position:sticky;top:0;z-index:30;display:flex;flex-direction:column;gap:.9rem;padding:1rem;background:#fff;border:1px solid var(--ln);border-radius:14px;margin-bottom:1.25rem;box-shadow:0 8px 24px rgba(15,23,42,.05)}
.cc-bar-main{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}
.cc-bar-title{order:1;display:flex;align-items:center;gap:.8rem;min-width:0;flex:1 1 260px}
.cc-bar-icon{width:42px;height:42px;border-radius:10px;background:var(--ps);color:var(--p);display:grid;place-items:center;flex-shrink:0}
.cc-bar-text{display:flex;flex-direction:column;min-width:0;gap:.12rem}
.cc-bar-text strong{font-size:1.25rem;font-weight:750;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-bar-text span{font-size:.78rem;color:var(--mu);font-weight:650;text-transform:uppercase}
.cc-bar-text strong + span{display:none}
.cc-tabs{order:3;width:100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.5rem;background:#f8fafc;padding:.35rem;border-radius:12px;border:1px solid #eef2f7}
.cc-tab{display:flex;align-items:center;justify-content:center;gap:.5rem;min-height:42px;border:0;background:transparent;color:var(--mu);font-size:.86rem;font-weight:700;padding:.45rem .6rem;border-radius:9px;white-space:nowrap}
.cc-tab:hover{background:#fff;color:var(--ink)}
.cc-tab.on{background:#fff;color:var(--p);box-shadow:0 1px 4px rgba(15,23,42,.1)}
.cc-tab-step{width:22px;height:22px;border-radius:999px;background:#e5e7eb;color:#4b5563;display:inline-flex;align-items:center;justify-content:center;font-size:.72rem;font-weight:800;flex-shrink:0}
.cc-tab.on .cc-tab-step,.cc-tab-step:has(svg){background:var(--p);color:#fff}
.cc-bar-actions{order:2;display:flex;align-items:center;justify-content:flex-end;gap:.55rem;flex-wrap:wrap}
.cc-meter{display:flex;align-items:center;gap:.5rem;font-size:.78rem;font-weight:750;color:var(--mu);padding:.35rem .55rem;border-radius:999px;background:#f9fafb;border:1px solid #eef2f7}
.cc-meter-track{width:72px;height:6px;background:#e8edf3;border-radius:9px;overflow:hidden}
.cc-meter-track div{height:100%;background:var(--p);border-radius:9px;transition:width .25s}
.cc-meter-track div.full{background:var(--good)}
@media(max-width:900px){.cc-bar{position:static}.cc-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}.cc-bar-actions{width:100%;justify-content:flex-start}}

/* buttons */
.cc-btn{display:inline-flex;align-items:center;justify-content:center;gap:.4rem;height:38px;padding:0 .9rem;border-radius:8px;border:1px solid var(--ln);background:#fff;color:var(--ink);font-size:.86rem;font-weight:700;white-space:nowrap}
.cc-btn:hover:not(:disabled){background:#f8fafc;border-color:#cbd5e1}
.cc-btn.sm{height:32px;padding:0 .7rem;font-size:.78rem}
.cc-btn.ghost{border-color:transparent;background:transparent;color:var(--mu)}
.cc-btn.primary{background:var(--p);border-color:var(--p);color:#fff}
.cc-btn.primary:hover:not(:disabled){filter:brightness(1.08);background:var(--p)}
.cc-btn.publish{background:#AF1F60;border-color:#AF1F60;color:#fff}
.cc-btn.publish:hover:not(:disabled){background:#97184f;border-color:#97184f;filter:none}
.cc-publish-sticky{background:#AF1F60!important;border-color:#AF1F60!important;color:#fff!important}
.cc-publish-sticky:hover:not(:disabled){background:#97184f!important;border-color:#97184f!important}
.cc-btn.danger{color:#dc2626}
.cc-btn.grow{flex:1;justify-content:center}
.cc-ico{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:7px;border:0;background:transparent;color:var(--mu)}
.cc-ico:hover:not(:disabled){background:#f1f5f9;color:var(--ink)}
.cc-ico.danger:hover:not(:disabled){background:#fef2f2;color:#dc2626}
.cc-link{border:0;background:none;color:var(--p);font-size:11.5px;font-weight:600;padding:0;display:inline-flex;align-items:center;gap:.2rem}
.cc-spin{animation:cc-spin 1.1s linear infinite}
@keyframes cc-spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.cc-spin{animation:none}}

/* layout */
.cc-grid-main{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:1.25rem;align-items:start}
.cc-grid-main > .cc-card:not(.cc-side){grid-column:1}
.cc-grid-main > .cc-side{grid-column:2;grid-row:1 / span 2}
.cc-grid-access{display:grid;grid-template-columns:1fr;gap:1.25rem;align-items:start}
.cc-grid-review{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1.25rem;align-items:start}
@media(max-width:900px){.cc-grid-main,.cc-grid-access,.cc-grid-review{grid-template-columns:1fr}}
@media(max-width:720px){.cc-tips-grid{grid-template-columns:1fr}}
.cc-side{position:sticky;top:128px}
@media(max-width:900px){.cc-side{position:static}}
.cc-stack{display:flex;flex-direction:column;gap:1rem}
.cc-stack.tight{gap:.7rem}
.cc-card{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:1.15rem;display:flex;flex-direction:column;gap:1rem;min-width:0;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.cc-card-h{display:flex;align-items:center;gap:.5rem;font-size:.95rem;font-weight:750}
.cc-card-h>span{display:inline-flex;align-items:center;gap:.4rem;flex-wrap:wrap}
.cc-card-h.between{justify-content:space-between}
.cc-card-h svg{color:var(--p)}
.cc-card-h .cc-btn.primary svg{color:#fff}
.cc-plain{background:none;border:0;padding:0}
.cc-tip-trigger-row{display:flex;justify-content:flex-end;margin-bottom:-.25rem}
.cc-tips-card{background:#fff;border:1px solid #f3d4e3;border-radius:10px;padding:.85rem;display:flex;flex-direction:column;gap:.75rem}
.cc-tips-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem}
.cc-tip{display:flex;gap:.65rem;padding:.75rem;border:1px solid #f3d4e3;border-radius:10px;background:#fff7fb;min-width:0}
.cc-tip>span{width:24px;height:24px;border-radius:999px;background:var(--p);color:#fff;display:grid;place-items:center;font-size:.72rem;font-weight:800;flex-shrink:0}
.cc-tip div{min-width:0}
.cc-tip strong{display:block;font-size:.86rem;font-weight:800;color:var(--ink);line-height:1.25}
.cc-tip p{margin:.18rem 0 0;color:var(--mu);font-size:.78rem;line-height:1.4}
.cc-row{display:flex;align-items:center;gap:.55rem}
.cc-row.wrap{flex-wrap:wrap}.cc-row.between{justify-content:space-between}
.grow{flex:1;min-width:0}
.cc-between{display:flex;justify-content:space-between;align-items:center}
.cc-muted{color:var(--mu)}
.cc-note{font-size:.86rem;margin:0;padding:.85rem;background:#f8fafc;border-radius:8px;text-align:center}
.cc-tag{font-style:normal;font-size:10.5px;font-weight:650;padding:.1rem .45rem;border-radius:99px;background:#f1f5f9;color:var(--mu)}
.cc-tag.warn{background:#fff7ed;color:var(--warn)}.cc-tag.ok{background:#f0fdf4;color:var(--good)}
.cc-badge{font-size:.72rem;font-weight:800;padding:.2rem .45rem;border-radius:6px;background:var(--p);color:#fff;white-space:nowrap}
.cc-badge.soft{background:var(--ps);color:var(--p)}.cc-badge.warn{background:#fff7ed;color:var(--warn)}

/* form */
.cc-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.9rem}
.cc-f{display:flex;flex-direction:column;gap:.38rem;min-width:0}
.cc-f.span2,.cc-fields .span2{grid-column:1/-1}
.cc-f>span{font-size:.8rem;font-weight:700;color:#4b5563}
.cc-f em{font-size:.76rem;color:var(--mu);font-style:normal}
.cc-in{width:100%;height:42px;padding:0 .8rem;border:1px solid var(--ln);border-radius:8px;background:#fff;color:var(--ink);font:inherit;font-size:.92rem}
textarea.cc-in{height:auto;padding:.75rem .8rem;line-height:1.55;resize:vertical}
.cc-in:hover{border-color:#cbd5e1}.cc-in:focus{border-color:var(--p);outline:0;box-shadow:0 0 0 3px var(--ps)}
.cc-skills-card{padding:22px!important}
.cc-skills-heading{display:flex;align-items:center;gap:12px;margin-bottom:22px}
.cc-skills-icon{display:grid;place-items:center;width:44px;height:44px;flex-shrink:0;background:var(--ps);color:var(--p);border:1px solid #f5dbe7;border-radius:12px}
.cc-skills-heading h3{margin:0;font-size:1rem;line-height:1.4;font-weight:750}
.cc-skills-heading p{margin:4px 0 0;font-size:.82rem;color:var(--mu);line-height:1.5}
.cc-skills-count{margin-left:auto;flex-shrink:0;border-radius:999px;padding:5px 10px;background:var(--ps);color:var(--p);font-size:.75rem;font-weight:700}
.cc-skills-controls{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
.cc-skills-controls .cc-f{min-width:0;margin:0;gap:8px}
.cc-skills-controls .cc-f>span{font-size:.78rem;font-weight:650;color:#475569}
.cc-skills-controls .cc-in{height:46px;font-size:.85rem;border-radius:10px}
.cc-skills-hint{margin:10px 0 0;color:var(--mu);font-size:.76rem;line-height:1.6}
.cc-skills-chips{display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:16px 0 0;list-style:none}
.cc-skills-chips li{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:6px 8px 6px 11px;border:1px solid #f1d5e2;border-radius:8px;background:var(--ps);color:var(--p);font-size:.76rem;line-height:1.5}
.cc-skills-chips li span{overflow-wrap:anywhere}
.cc-skills-chips button{display:grid;place-items:center;flex-shrink:0;width:24px;height:24px;border:0;border-radius:5px;background:transparent;color:inherit;cursor:pointer}
.cc-skills-chips button:hover{background:#f5dbe7}
.cc-skills-note{display:flex;align-items:flex-start;gap:9px;margin-top:20px;padding:12px 14px;border:1px solid #edf0f4;border-radius:10px;background:#f8fafc;color:#64748b}
.cc-skills-note>svg{flex-shrink:0;margin-top:2px}
.cc-skills-note p{margin:0;font-size:.76rem;line-height:1.65}
@media(max-width:640px){.cc-skills-controls{grid-template-columns:1fr}.cc-skills-card{padding:16px!important}.cc-skills-heading{flex-wrap:wrap}.cc-skills-heading>div:nth-child(2){flex:1;min-width:160px}.cc-skills-count{margin-left:56px}}
.cc-skills-options{max-height:300px;overflow-y:auto;overflow-x:hidden;padding:6px;background:#fff;border:1px solid var(--ln);border-radius:8px}
.cc-skills-options .skill-choice{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;border:0;border-radius:6px;margin:0;padding:11px 12px;text-align:left;font-size:.82rem;line-height:1.5;cursor:pointer}
.cc-skills-options .skill-choice span{min-width:0;overflow-wrap:anywhere}
.cc-skills-options input{width:16px;height:16px;flex-shrink:0;accent-color:var(--p)}
.cc-skills-options .skill-choice:hover,.cc-skills-options .skill-choice:focus-within{background:var(--ps)}
.cc-skills-options .skill-choice.is-selected{background:var(--ps)}
.cc-title-in{font-weight:700;height:40px}
.cc-w-type{width:150px;flex-shrink:0}.cc-w-dept{width:160px;flex-shrink:0}
.cc-seg{display:grid;grid-template-columns:1fr 1fr;gap:.35rem;background:#f8fafc;padding:.35rem;border-radius:10px;border:1px solid #eef2f7}
.cc-seg button{display:flex;align-items:center;justify-content:center;gap:.45rem;border:0;background:transparent;border-radius:8px;padding:.7rem;font-size:.9rem;font-weight:700;color:var(--mu)}
.cc-seg button.on{background:#fff;color:var(--p);box-shadow:0 1px 2px rgba(15,23,42,.08)}
.cc-switch{display:flex;align-items:center;gap:.55rem;padding:.75rem .85rem;border:1px solid var(--ln);border-radius:9px;background:#f8fafc;font-size:.9rem;font-weight:700;cursor:pointer}
.cc-switch input{accent-color:var(--p);width:15px;height:15px}.cc-switch svg{color:var(--p)}

/* cover */
.cc-cover{position:relative;height:120px;border-radius:9px;overflow:hidden;background:#0f172a}
.cc-cover img{width:100%;height:100%;object-fit:cover}
.cc-cover-actions{position:absolute;right:6px;bottom:6px;display:flex;gap:4px}
.cc-drop{position:relative;display:flex;align-items:center;gap:.65rem;padding:.7rem .8rem;border:1.5px dashed #cbd5e1;border-radius:10px;background:#f8fafc;color:var(--mu);cursor:pointer}
.cc-drop:hover,.cc-drop.drag{border-color:var(--p);background:var(--ps);color:var(--p)}
.cc-drop div{display:flex;flex-direction:column;line-height:1.35}
.cc-drop strong{font-size:12px;color:var(--ink)}.cc-drop span{font-size:11px;color:var(--mu)}
.cc-drop.file input{position:absolute;inset:0;opacity:0;cursor:pointer}
.cc-chips{display:flex;gap:.35rem}
.cc-chip{width:24px;height:24px;border-radius:7px;border:2px solid transparent;display:grid;place-items:center;color:#fff}
.cc-chip.on{border-color:var(--ink)}
.cc-color-field{display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-size:12px;color:var(--mu);font-weight:650}
.cc-color-field input{width:42px;height:30px;border:1px solid var(--ln);border-radius:8px;background:#fff;padding:2px;cursor:pointer}

/* modules */
.cc-module{border-left:3px solid var(--p)}
.cc-module-h{display:flex;align-items:center;gap:.45rem}
.cc-count{font-size:11px;font-weight:650;color:var(--mu);background:#f1f5f9;border-radius:99px;padding:.1rem .45rem}
.cc-lessons{display:flex;flex-direction:column;gap:.35rem}
.cc-lesson{border:1px solid var(--ln);border-radius:9px;overflow:hidden}
.cc-lesson.open{border-color:#cbd5e1}
.cc-lesson-h{display:flex;align-items:center;gap:.5rem;padding:.35rem .55rem;cursor:pointer;background:#f8fafc;color:var(--mu)}
.cc-lesson-h:hover{background:#f1f5f9}
.cc-lesson-t{flex:1;min-width:0;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-vid{display:inline-flex;align-items:center;gap:.2rem;font-size:11px;color:#059669}
.cc-lesson-a{display:flex;gap:0}
.cc-lesson-b{padding:.7rem;border-top:1px solid var(--ln)}
.cc-empty{display:flex;align-items:center;justify-content:center;gap:.4rem;padding:.7rem;border:1.5px dashed #cbd5e1;border-radius:9px;background:#f8fafc;color:var(--mu);font-size:12px;font-weight:600}
.cc-empty:hover{border-color:var(--p);color:var(--p)}
.cc-reader{padding:.9rem;border:1px solid var(--ln);border-radius:9px;min-height:200px;white-space:pre-wrap;line-height:1.6;font-size:13px}

/* quiz */
.cc-q{border:1px solid var(--ln);border-radius:9px;padding:.6rem;display:flex;flex-direction:column;gap:.5rem;background:#fcfdfe}
.cc-q-t{font-weight:650;font-size:12.5px}
.cc-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.4rem}
.cc-optrow{display:flex;align-items:center;gap:.4rem;padding:.25rem;border:1px solid var(--ln);border-radius:9px;background:#fff}
.cc-optrow.ok{border-color:var(--good);background:#f0fdf4}
.cc-optrow button{width:22px;height:22px;border-radius:50%;border:0;background:#cbd5e1;color:#fff;font-size:11px;font-weight:750;flex-shrink:0}
.cc-optrow.ok button{background:var(--good)}
.cc-optrow .cc-in{height:28px;border-color:transparent;background:transparent}
.cc-opt{display:inline-flex;align-items:center;gap:.35rem;padding:.35rem .7rem;border:1px solid var(--ln);border-radius:8px;background:#fff;font-size:12px;font-weight:550}
.cc-opt.ok{border-color:var(--good);background:#f0fdf4;color:#166534}
.cc-opt.bad{border-color:#dc2626;background:#fef2f2;color:#991b1b}

/* people & files */
.cc-pills{display:flex;background:#f1f5f9;padding:2px;border-radius:8px}
.cc-pills button{border:0;background:transparent;padding:.2rem .55rem;border-radius:6px;font-size:11.5px;font-weight:600;color:var(--mu)}
.cc-pills button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(15,23,42,.08)}
.cc-search{position:relative;display:flex;align-items:center}
.cc-search>svg{position:absolute;left:9px;color:var(--mu)}
.cc-search .cc-in{padding-left:28px;padding-right:26px}
.cc-search button{position:absolute;right:6px;border:0;background:none;color:var(--mu);display:grid}
.cc-people{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:.4rem;max-height:340px;overflow-y:auto;padding:2px}
.cc-person{display:flex;align-items:center;gap:.5rem;padding:.4rem .5rem;border:1px solid var(--ln);border-radius:9px;cursor:pointer;background:#fff;min-width:0}
.cc-person:hover{border-color:#cbd5e1}.cc-person.on{border-color:var(--p);background:var(--ps)}
.cc-person input{accent-color:var(--p);width:14px;height:14px;flex-shrink:0}
.cc-av{width:26px;height:26px;border-radius:50%;color:#fff;font-size:10px;font-weight:700;display:grid;place-items:center;flex-shrink:0}
.cc-person div,.cc-files div{display:flex;flex-direction:column;min-width:0;flex:1;line-height:1.3}
.cc-person strong,.cc-files strong{font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-person span,.cc-files span{font-size:10.5px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-empty-box{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:.4rem;padding:1.2rem;color:var(--mu);background:#f8fafc;border:1px dashed #cbd5e1;border-radius:9px}
.cc-assign-card{padding:22px;gap:18px}
.cc-assign-heading{display:flex;align-items:center;gap:12px}
.cc-assign-title{flex:1;min-width:0}
.cc-assign-title h3{margin:0;font-size:1rem;line-height:1.4;font-weight:750}
.cc-assign-title p{margin:4px 0 0;color:var(--mu);font-size:.82rem;line-height:1.5}
.cc-assign-total{display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0}
.cc-assign-total>strong{font-size:1.35rem;color:var(--p);line-height:1.2}
.cc-assign-total strong span{font-size:.95rem;font-weight:500;color:#94a3b8}
.cc-assign-total>span{font-size:.72rem;color:var(--mu)}
.cc-assign-progress{height:5px;background:#f1f5f9;border-radius:99px;overflow:hidden;margin-top:-4px}
.cc-assign-progress>div{height:100%;background:var(--p);border-radius:99px;transition:width .2s}
.cc-assign-toolbar .cc-pills{padding:4px;border:1px solid #edf0f4;border-radius:10px;gap:3px}
.cc-assign-toolbar .cc-pills button{padding:7px 12px;font-size:.78rem;border-radius:7px}
.cc-assign-toolbar .cc-pills button.on{color:var(--p)}
.cc-assign-deadline{display:grid;grid-template-columns:minmax(130px,1fr) minmax(180px,240px);align-items:center;gap:5px 20px;background:#f8fafc;border:1px solid #edf0f4;border-radius:10px;padding:14px 16px}
.cc-assign-deadline>span{font-size:.82rem;font-weight:650}
.cc-assign-deadline input{grid-column:2;grid-row:1 / span 2;background:#fff}
.cc-assign-deadline em{grid-column:1;font-size:.75rem;line-height:1.5}
.cc-assign-filters .cc-in{height:44px;border-radius:10px;font-size:.85rem}
.cc-filter-trigger{height:44px;white-space:nowrap;display:inline-flex;align-items:center;gap:7px}.cc-filter-trigger span{min-width:18px;height:18px;border-radius:999px;background:var(--p);color:#fff;font-size:.68rem;display:grid;place-items:center}.cc-filter-modal{position:fixed;inset:0;z-index:100001;background:rgba(15,23,42,.42);display:grid;place-items:center;padding:1rem}.cc-filter-modal-box{width:min(560px,100%);background:#fff;border-radius:14px;padding:1.35rem;box-shadow:0 24px 60px rgba(15,23,42,.25);display:grid;gap:1.25rem}.cc-filter-modal-head{display:flex;justify-content:space-between;gap:1rem}.cc-filter-modal-head h3{margin:0;font-size:1.05rem}.cc-filter-modal-head p{margin:.3rem 0 0;color:var(--mu);font-size:.82rem}.cc-filter-group{display:grid;gap:.65rem}.cc-filter-group>strong{font-size:.82rem;color:#334155}.cc-filter-chips{display:flex;flex-wrap:wrap;gap:.55rem}.cc-filter-chips button{border:1px solid #cbd5e1;background:#fff;color:#475569;border-radius:999px;padding:.45rem .75rem;font-size:.78rem;font-weight:650;cursor:pointer}.cc-filter-chips button.selected{border-color:var(--p);background:var(--ps);color:var(--p)}.cc-filter-modal-actions{display:flex;justify-content:space-between;gap:.75rem;padding-top:.25rem;border-top:1px solid #edf0f4}
.cc-assign-list-label{display:flex;justify-content:space-between;font-size:.75rem;font-weight:650;color:#64748b;margin-bottom:-8px}
.cc-assign-list-label>span:last-child{font-weight:400}
.cc-assign-card .cc-people{grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;max-height:420px;padding:3px}
.cc-assign-card .cc-person{gap:10px;padding:13px 12px;border-radius:10px;transition:border-color .15s,background .15s}
.cc-assign-card .cc-person:focus-within{outline:2px solid var(--p);outline-offset:1px}
.cc-assign-card .cc-person input{width:16px;height:16px}
.cc-assign-card .cc-person .cc-av{width:36px;height:36px;color:#fff;font-size:11px}
.cc-assign-card .cc-person div{gap:3px}
.cc-assign-card .cc-person strong{font-size:.82rem}
.cc-assign-card .cc-person div>span{font-size:.73rem}
.cc-assign-card .cc-person small{font-size:.68rem;color:#64748b;overflow-wrap:anywhere}
@media(max-width:640px){.cc-assign-card{padding:16px}.cc-assign-heading{flex-wrap:wrap}.cc-assign-total{margin-left:auto}.cc-assign-deadline{grid-template-columns:1fr}.cc-assign-deadline input{grid-column:1;grid-row:2}.cc-assign-deadline em{grid-row:3}.cc-assign-filters{flex-wrap:wrap}.cc-assign-filters .cc-search,.cc-filter-trigger{width:100%;flex-basis:100%}.cc-assign-card .cc-people{grid-template-columns:minmax(0,1fr)}.cc-assign-toolbar .cc-pills button{padding:7px 9px}}
.cc-files{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.35rem}
.cc-files li{display:flex;align-items:center;gap:.5rem;padding:.4rem .5rem;border:1px solid var(--ln);border-radius:9px}
.cc-ft{font-size:10px;font-weight:800;padding:.2rem .35rem;border-radius:5px;flex-shrink:0}

/* review */
.cc-survey-toggle{display:inline-flex;align-items:center;gap:9px;font-size:.76rem;font-weight:700;color:#475569;cursor:pointer}.cc-survey-toggle input{position:absolute;opacity:0;width:1px;height:1px}.cc-survey-toggle-track{width:40px;height:22px;border-radius:999px;background:#cbd5e1;position:relative;transition:background .2s;flex-shrink:0}.cc-survey-toggle-track:after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0003;transition:transform .2s}.cc-survey-toggle input:checked+.cc-survey-toggle-track{background:var(--p)}.cc-survey-toggle input:checked+.cc-survey-toggle-track:after{transform:translateX(18px)}.cc-survey-toggle input:focus-visible+.cc-survey-toggle-track{outline:2px solid var(--p);outline-offset:3px}
.cc-survey-settings{display:grid;gap:10px;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px}.cc-survey-option{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;cursor:pointer}.cc-survey-option input{margin:3px 0 0;accent-color:var(--p);flex-shrink:0}.cc-survey-option span{display:grid;gap:4px}.cc-survey-option strong{font-size:.82rem;color:#334155}.cc-survey-option small,.cc-survey-settings p{font-size:.75rem;line-height:1.5;color:#64748b;margin:0}
.cc-review-page{display:flex;flex-direction:column;gap:1.25rem}
.cc-review-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.9rem}
.cc-review-stat{display:flex;align-items:center;gap:.8rem;min-width:0;background:#fff;border:1px solid var(--ln);border-radius:12px;padding:1rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.cc-review-stat-ico{width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:var(--ps);color:var(--p);flex-shrink:0}
.cc-review-stat div{min-width:0;display:flex;flex-direction:column;gap:.12rem}
.cc-review-stat span:not(.cc-review-stat-ico){font-size:.72rem;font-weight:800;color:var(--mu);text-transform:uppercase}
.cc-review-stat strong{font-size:1rem;font-weight:800;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc-review-card{gap:1rem;padding:1.2rem}
.cc-review-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem}
.cc-review-card-head h3{font-size:1.05rem;font-weight:800;line-height:1.2}
.cc-eyebrow{display:block;margin-bottom:.2rem;font-size:.72rem;font-weight:800;text-transform:uppercase;color:var(--mu)}
.cc-review-score{display:inline-flex;align-items:center;justify-content:center;min-width:46px;height:30px;border-radius:999px;background:#fff7ed;color:var(--warn);font-size:.82rem;font-weight:800;border:1px solid #fed7aa}
.cc-review-score.ready{background:#f0fdf4;color:var(--good);border-color:#bbf7d0}
.cc-review-progress{height:8px;background:#f1f5f9;border-radius:999px;overflow:hidden}
.cc-review-progress div{height:100%;background:var(--p);border-radius:999px;transition:width .25s}
.cc-check{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.55rem}
.cc-check li{display:flex;align-items:center;gap:.65rem;min-height:44px;padding:.65rem .75rem;border:1px solid #fed7aa;border-radius:10px;background:#fff7ed;color:var(--warn);font-weight:700}
.cc-check li span:not(.cc-check-icon){flex:1;min-width:0}
.cc-check-icon{width:24px;height:24px;border-radius:999px;display:grid;place-items:center;background:#fff;color:var(--warn);flex-shrink:0}
.cc-check li.ok{color:var(--ink);background:#f8fafc;border-color:var(--ln)}
.cc-check li.ok .cc-check-icon{background:#f0fdf4;color:var(--good)}
.cc-check li.ok svg{color:var(--good)}
.cc-review-actions{display:flex;align-items:center;gap:.6rem;margin-top:.15rem}
.cc-preview-card{overflow:hidden}
.cc-preview-card .cc-review-card-head svg{color:var(--p);flex-shrink:0}
.cc-preview-shell{border:1px solid #eef2f7;border-radius:12px;background:#f8fafc;padding:1rem;display:flex;justify-content:center;align-items:flex-start;overflow:hidden}
.cc-preview-shell > *{width:100%;max-width:420px}
@media(max-width:980px){.cc-review-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.cc-review-summary{grid-template-columns:1fr}.cc-review-actions{flex-direction:column}.cc-review-actions .cc-btn{width:100%}}

/* modal */
.cc-modal{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.7);display:grid;place-items:center;padding:1rem}
.cc-modal-box{width:100%;max-width:760px;background:#000;border-radius:12px;overflow:hidden}
.cc-modal-h{display:flex;justify-content:space-between;align-items:center;padding:.5rem .8rem;background:#1e293b;color:#fff;font-size:12.5px;font-weight:650}
.cc-modal-h span{display:inline-flex;align-items:center;gap:.4rem}
.cc-modal-h button{border:0;background:none;color:#fff;display:grid}
.cc-ratio{position:relative;padding-bottom:56.25%;height:0}
.cc-ratio iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
`;
