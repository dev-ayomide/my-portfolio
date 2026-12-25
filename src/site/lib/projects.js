import { projectsService } from '../../services/projectsService';
import { toProjectList } from './viewModel';

export async function loadProjects() {
  const { data, error } = await projectsService.getProjects();
  // If Supabase is down, still show the projects that live in the code.
  if (error) return toProjectList([]);
  return toProjectList(data || []);
}
