import { hydrate, mount } from 'svelte';
import Workspace from './ui/Workspace.svelte';
import './style.css';

const target = document.querySelector<HTMLElement>('#workspace-root');
if (!target) throw Error('Could not find the Semester workspace root.');
if (target.hasAttribute('data-prerendered')) hydrate(Workspace, { target });
else mount(Workspace, { target });
