import React from 'react';
import { useTranslation } from '../i18n';

export default function LegalLayout({ title, updated, sections, children }) {
  const { loc } = useTranslation();
  const note = loc('', 'This document is provided in Ukrainian, which is its official version.', 'Документ приведён на украинском языке — это его официальная редакция.');

  return (
    <div className="bg-stone-50 min-h-screen px-4 sm:px-6 pt-8 sm:pt-12 pb-16">
      <article className="max-w-3xl mx-auto text-stone-700 text-sm leading-relaxed">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-stone-900">{title}</h1>
        <p className="mt-2 text-xs text-stone-500">Редакція від {updated}</p>
        {note && <p className="mt-3 rounded-xl bg-stone-100 p-3 text-xs">{note}</p>}

        {sections.map(([heading, paragraphs], i) => (
          <section key={heading} className="mt-8">
            <h2 className="mb-3 text-lg font-extrabold text-stone-900">{i + 1}. {heading}</h2>
            {paragraphs.map((text, j) => (
              <p key={j} className="mb-2">{i + 1}.{j + 1}. {text}</p>
            ))}
          </section>
        ))}
        {children}
      </article>
    </div>
  );
}
