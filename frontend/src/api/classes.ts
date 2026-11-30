import request from '@/utils/request';
import type { TeachingClass } from '@/types/class';

export const listClasses = async (): Promise<TeachingClass[]> => request.get<TeachingClass[]>('/classes');
