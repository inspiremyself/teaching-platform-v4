export type ClassStatus = 'ACTIVE' | 'ARCHIVED';

export interface ClassAssignment {
  role: 'HEAD' | 'SUBJECT';
  subjectId: number | null;
  subjectName: string | null;
}

export interface TeachingClass {
  id: number;
  name: string;
  code: string;
  status: ClassStatus;
  studentCount: number;
  myAssignment: ClassAssignment;
}

/** 教师布置目标选择器使用的本班学生选项，由教师班级学生端点返回。 */
export interface ClassStudentOption {
  id: number;
  studentNo: string;
  name: string;
}
