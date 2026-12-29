export type WorkoutTemplate = {
  id: string
  name: string
  exerciseUniqueNames: string[]
  isVisible: boolean
  note: string
}

export type WorkoutTemplateInput = Omit<WorkoutTemplate, "id" | "isVisible" | "note"> & {
  isVisible?: boolean
  note?: string
}

export function getSelectableTemplates(templates: WorkoutTemplate[]): WorkoutTemplate[] {
  return templates.filter((template) => template.isVisible)
}
