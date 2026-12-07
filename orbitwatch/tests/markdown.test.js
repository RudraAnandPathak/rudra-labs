import { describe, it, expect } from 'vitest';
import { renderMarkdown } from '../src/lib/markdown.js';

describe('renderMarkdown', () => {
  it('escapes HTML before formatting', () => {
    expect(renderMarkdown('<img src=x onerror=alert(1)> **hi**')).toBe('<p>&lt;img src=x onerror=alert(1)&gt; <strong>hi</strong></p>');
  });
  it('renders bullet lists and paragraphs', () => {
    expect(renderMarkdown('Intro\n\n- one\n- two')).toBe('<p>Intro</p><ul><li>one</li><li>two</li></ul>');
  });
});
