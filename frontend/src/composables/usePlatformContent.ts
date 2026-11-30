import { computed, ref } from 'vue';
import type { InjectionKey } from 'vue';
import {
  changePlatformSubjectStatus,
  createPlatformSubject,
  createPlatformTextbook,
  createPlatformTextbookSection,
  deletePlatformCourseware,
  generateCourseware,
  getPlatformCourseware,
  grantCoursewareSchools,
  listCoursewareGrants,
  listPlatformCoursewares,
  listPlatformContentSubjects,
  listPlatformTextbookSections,
  listPlatformTextbooks,
  publishCourseware,
  readCoursewareAssetBlob,
  revokeCoursewareSchool,
  unpublishCourseware,
  updatePlatformCourseware,
  uploadCoursewareAsset,
} from '@/api/platformContent';
import { listPlatformSchools } from '@/api/admin';
import { usePagedList } from '@/composables/usePagedList';
import { fetchAllPages } from '@/utils/listQuery';
import type {
  CoursewareDetail,
  CoursewareItem,
  GenerateCoursewarePayload,
  PlatformSubjectItem,
  SectionPayload,
  ShareGrantItem,
  TextbookItem,
  TextbookSectionItem,
  UpdateCoursewarePayload,
} from '@/types/platformContent';
import type { PlatformSchoolItem } from '@/types/admin';

export interface GenerateForm {
  title: string;
  subtitle: string;
  globalSubjectId: number | null;
  textbookSectionId: number | null;
  coursewareId: number | null;
}

export const usePlatformContent = () => {
  const schools = ref<PlatformSchoolItem[]>([]);
  const current = ref<CoursewareDetail | null>(null);
  const loading = ref(false);
  const generateForm = ref<GenerateForm>({
    title: '',
    subtitle: '',
    globalSubjectId: null,
    textbookSectionId: null,
    coursewareId: null,
  });
  const generation = ref(0);
  const textbookSubjectFilter = ref<number | null>(null);
  const sectionTextbookId = ref<number | null>(null);
  const grantCoursewareId = ref<number | null>(null);

  const subjectsList = usePagedList<PlatformSubjectItem>({
    fetch: query => listPlatformContentSubjects(query),
    defaultSortBy: 'code',
    defaultSortDir: 'asc',
  });
  const textbooksList = usePagedList<TextbookItem>({
    fetch: query => listPlatformTextbooks(textbookSubjectFilter.value, query),
    defaultSortBy: 'id',
    defaultSortDir: 'desc',
  });
  const textbookSectionsList = usePagedList<TextbookSectionItem>({
    fetch: async query => {
      if (!sectionTextbookId.value) {
        return { list: [], total: 0 };
      }
      return listPlatformTextbookSections(sectionTextbookId.value, query);
    },
    defaultSortBy: 'sortOrder',
    defaultSortDir: 'asc',
    pageSize: 20,
  });
  const coursewaresList = usePagedList<CoursewareItem>({
    fetch: query => listPlatformCoursewares(query),
    defaultSortBy: 'id',
    defaultSortDir: 'desc',
  });
  const grantsList = usePagedList<ShareGrantItem>({
    fetch: async query => {
      if (!grantCoursewareId.value) {
        return { list: [], total: 0 };
      }
      return listCoursewareGrants(grantCoursewareId.value, query);
    },
    defaultSortBy: 'schoolId',
    defaultSortDir: 'asc',
  });

  const subjects = subjectsList.rows;
  const textbooks = textbooksList.rows;
  const textbookSections = textbookSectionsList.rows;
  const coursewares = coursewaresList.rows;
  const grants = grantsList.rows;

  const publishedCoursewares = computed(() =>
    coursewares.value.filter((item) => item.status === 'PUBLISHED'),
  );

  const loadSubjects = subjectsList.load;
  const loadTextbooks = textbooksList.load;
  const loadCoursewares = coursewaresList.load;

  const loadTextbookSections = async (textbookId: number) => {
    sectionTextbookId.value = textbookId;
    textbookSectionsList.setFilter('keyword', undefined);
    await textbookSectionsList.onFilterChange();
  };

  const loadGrants = async (coursewareId: number) => {
    grantCoursewareId.value = coursewareId;
    grantsList.setFilter('keyword', undefined);
    await grantsList.onFilterChange();
  };

  const loadSchools = async () => {
    // 授权下拉需要完整学校集合，按分页逐页取回
    schools.value = await fetchAllPages(query => listPlatformSchools(query));
  };

  const loadCurrent = async (coursewareId: number) => {
    const snapshot = ++generation.value;
    const detail = await getPlatformCourseware(coursewareId);
    if (snapshot !== generation.value) {
      return;
    }
    current.value = detail;
  };

  const loadAll = async () => {
    loading.value = true;
    try {
      await Promise.all([
        subjectsList.load(),
        textbooksList.load(),
        coursewaresList.load(),
        loadSchools(),
      ]);
    } finally {
      loading.value = false;
    }
  };

  const toggleSubjectStatus = async (subject: PlatformSubjectItem) => {
    const next = subject.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    await changePlatformSubjectStatus(subject.id, next);
    await subjectsList.load();
  };

  const addSubject = async (code: string, name: string) => {
    await createPlatformSubject({ code, name });
    await subjectsList.onFilterChange();
  };

  const addTextbook = async (globalSubjectId: number, code: string, title: string) => {
    await createPlatformTextbook({ globalSubjectId, code, title });
    await textbooksList.onFilterChange();
  };

  const addTextbookSection = async (
    textbookId: number,
    heading: string,
    sortOrder: number,
    parentId: number | null,
  ) => {
    await createPlatformTextbookSection(textbookId, { heading, sortOrder, parentId });
    await loadTextbookSections(textbookId);
  };

  const runGenerate = async () => {
    const form = generateForm.value;
    if (!form.globalSubjectId || !form.textbookSectionId) {
      throw new Error('请选择平台学科与教材小节');
    }
    const snapshot = ++generation.value;
    const payload: GenerateCoursewarePayload = {
      coursewareId: form.coursewareId,
      globalSubjectId: form.globalSubjectId,
      textbookSectionId: form.textbookSectionId,
      title: form.title,
      subtitle: form.subtitle,
    };
    const detail = await generateCourseware(payload);
    if (snapshot !== generation.value) {
      return null;
    }
    current.value = detail;
    await coursewaresList.onFilterChange();
    return detail;
  };

  const saveCourseware = async (coursewareId: number, payload: UpdateCoursewarePayload) => {
    current.value = await updatePlatformCourseware(coursewareId, payload);
    await coursewaresList.load();
  };

  const publish = async (coursewareId: number) => {
    current.value = await publishCourseware(coursewareId);
    await coursewaresList.load();
  };

  const unpublish = async (coursewareId: number) => {
    current.value = await unpublishCourseware(coursewareId);
    await coursewaresList.load();
  };

  const remove = async (coursewareId: number) => {
    await deletePlatformCourseware(coursewareId);
    if (current.value?.courseware.id === coursewareId) {
      current.value = null;
    }
    await coursewaresList.load();
  };

  const grant = async (coursewareId: number, schoolIds: number[]) => {
    await grantCoursewareSchools(coursewareId, { schoolIds });
    await grantsList.onFilterChange();
    await coursewaresList.load();
  };

  const revoke = async (coursewareId: number, schoolId: number) => {
    await revokeCoursewareSchool(coursewareId, schoolId);
    await loadGrants(coursewareId);
  };

  const uploadAsset = async (coursewareId: number, file: File) => {
    await uploadCoursewareAsset(coursewareId, file);
    await loadCurrent(coursewareId);
  };

  const readAsset = async (path: string): Promise<string> => {
    const detail = current.value;
    if (!detail) {
      return '';
    }
    const asset = detail.assets.find((item) => item.filePath === path);
    if (!asset) {
      return '';
    }
    const blob = await readCoursewareAssetBlob(detail.courseware.id, asset.id);
    return URL.createObjectURL(blob);
  };

  const sectionsPayload = (detail: CoursewareDetail): SectionPayload[] =>
    detail.sections.map((section) => ({
      id: section.id,
      heading: section.heading,
      sortOrder: section.sortOrder,
      contentJson: section.contentJson,
    }));

  return {
    subjects,
    textbooks,
    textbookSections,
    coursewares,
    publishedCoursewares,
    grants,
    schools,
    current,
    loading,
    generateForm,
    generation,
    textbookSubjectFilter,
    sectionTextbookId,
    grantCoursewareId,
    subjectsList,
    textbooksList,
    textbookSectionsList,
    coursewaresList,
    grantsList,
    loadAll,
    loadSubjects,
    loadTextbooks,
    loadTextbookSections,
    loadCoursewares,
    loadSchools,
    loadGrants,
    loadCurrent,
    toggleSubjectStatus,
    addSubject,
    addTextbook,
    addTextbookSection,
    runGenerate,
    saveCourseware,
    publish,
    unpublish,
    remove,
    grant,
    revoke,
    uploadAsset,
    readAsset,
    sectionsPayload,
  };
};

export type PlatformContentContext = ReturnType<typeof usePlatformContent>;

export const platformContentKey: InjectionKey<PlatformContentContext> = Symbol('platform-content');
