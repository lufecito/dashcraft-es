// User-defined function helper messages. English is the source text and fallback; Spanish is the
// default interface language. `{name}` marks an interpolated value.

export const functionsEnglish = {
  'functions.nameRequired': 'Enter a name',
  'functions.nameInvalid': 'Use letters, digits, _ and . (a letter or _ first), e.g. Sales.Net',
  'functions.nameExists': "A function named '{name}' already exists",
  'functions.definitionRequired': 'Enter a definition, e.g. (x) => x * 2',
  'functions.definitionShape': 'A definition has parameters and a body: (x) => x * 2',
  'functions.callsIt': '{location} calls it',
  'functions.callsItMore': '{location} and {count} more call it',
} as const

export const functionsSpanish = {
  'functions.nameRequired': 'Escribe un nombre',
  'functions.nameInvalid': 'Usa letras, dígitos, _ y . (primero una letra o _), p. ej. Sales.Net',
  'functions.nameExists': "Ya existe una función llamada '{name}'",
  'functions.definitionRequired': 'Escribe una definición, p. ej. (x) => x * 2',
  'functions.definitionShape': 'Una definición tiene parámetros y un cuerpo: (x) => x * 2',
  'functions.callsIt': '{location} la llama',
  'functions.callsItMore': '{location} y {count} más la llaman',
} satisfies Partial<Record<keyof typeof functionsEnglish, string>>
