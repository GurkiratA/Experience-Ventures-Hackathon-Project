/** Link to "Ask your nurse", keeping ?mother=<id> when the page was opened with one. */
export function askNurseLink(motherParam: string | null): string {
  return motherParam ? `/mother/ask?mother=${encodeURIComponent(motherParam)}` : '/mother/ask'
}
