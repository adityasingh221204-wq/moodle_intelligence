/* Made By Aditya Singh */
/* Group Moodle course files by course, then by section. Pure helpers so the
   Files screen and its tests use the same order. */
import type { Resource } from '../shared/types'

export interface FileSectionGroup {
  section: string
  files: Resource[]
}

export interface FileCourseGroup {
  courseId: string
  courseName: string
  sections: FileSectionGroup[]
  files: Resource[]
}

export function groupFilesByCourse(
  resources: Resource[],
  courses: { courseId: string; courseName: string }[] = [],
  filterCourseId?: string | null,
): FileCourseGroup[] {
  const groups: FileCourseGroup[] = []
  const byCourse = new Map<string, FileCourseGroup>()
  const addCourse = (courseId: string, courseName: string) => {
    if (filterCourseId && courseId !== filterCourseId) return null
    let group = byCourse.get(courseId)
    if (!group) {
      group = { courseId, courseName, sections: [], files: [] }
      byCourse.set(courseId, group)
      groups.push(group)
    }
    return group
  }

  // Keep Moodle's course order first, so empty courses still show a heading.
  for (const course of courses) addCourse(course.courseId, course.courseName)

  for (const file of resources) {
    const group = addCourse(file.courseId, file.courseName)
    if (!group) continue
    group.files.push(file)
    const sectionName = file.section?.trim() || 'Course files'
    let section = group.sections.find((item) => item.section === sectionName)
    if (!section) {
      section = { section: sectionName, files: [] }
      group.sections.push(section)
    }
    section.files.push(file)
  }

  return groups
}

const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

export function sortFileGroup(group: FileCourseGroup): FileCourseGroup {
  return {
    ...group,
    files: [...group.files].sort((a, b) => COLLATOR.compare(a.name, b.name)),
    sections: group.sections.map((section) => ({
      ...section,
      files: [...section.files].sort((a, b) => COLLATOR.compare(a.name, b.name)),
    })),
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
