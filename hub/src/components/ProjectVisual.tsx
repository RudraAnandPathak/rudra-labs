import Image from 'next/image';
import type { Project } from '@/data/types';
import { ProjectArt } from './ProjectArt';

/**
 * Shows the project's real screenshot when one exists on disk. Otherwise it
 * renders generated artwork that is explicitly labelled as a placeholder, so
 * nobody mistakes it for a screenshot.
 */
export function ProjectVisual({
  project,
  index = 0,
  priority = false,
  sizes = '(min-width: 1024px) 60vw, 100vw',
  className = '',
  showLabel = true,
}: {
  project: Project;
  index?: number;
  priority?: boolean;
  sizes?: string;
  className?: string;
  showLabel?: boolean;
}) {
  const shots = project.images.filter((i) => i.kind !== 'logo');
  const img = shots[index];
  if (img) {
    return (
      <Image
        src={img.src}
        alt={img.alt}
        width={img.width}
        height={img.height}
        sizes={sizes}
        priority={priority}
        className={`h-full w-full object-cover object-top ${className}`}
      />
    );
  }
  return (
    <div className={`relative h-full w-full overflow-hidden bg-charcoal text-bone ${className}`} role="img" aria-label={`Placeholder artwork for ${project.name}. No screenshot has been added yet.`}>
      <ProjectArt motif={project.theme.motif} seed={project.slug} accent={project.theme.accent} className="absolute inset-0 h-full w-full" />
      {showLabel && (
        <span className="absolute bottom-3 left-3 rounded-full border border-white/15 bg-black/50 px-3 py-1 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-white/80 backdrop-blur">
          Placeholder · no screenshot yet
        </span>
      )}
    </div>
  );
}
