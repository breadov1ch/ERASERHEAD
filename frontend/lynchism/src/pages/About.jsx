import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../i18n';

export default function About() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 px-6 py-12 md:py-20 flex flex-col items-center">
      <div className="max-w-4xl w-full">
        {/* Header */}
        <div className="border-b border-stone-200 pb-8 mb-12">
          <h1 className="poster text-6xl md:text-9xl text-stone-900">
            ERASERHEAD
          </h1>
          <p className="text-stone-600 text-xs md:text-sm mt-4 max-w-xl">
            {t("about_hero_sub")}
          </p>
        </div>

        {/* Quotes & Statement */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-16">
          <div className="border-l border-stone-200 pl-6 space-y-4">
            <p className="text-stone-600 text-[13px] font-bold">
              {t("about_philosophy_title")}
            </p>
            <p className="text-sm md:text-base leading-relaxed text-stone-700 font-sans">
              {t("about_philosophy_text")}
            </p>
          </div>
          <div className="border-l border-stone-200 pl-6 space-y-4">
            <p className="text-stone-600 text-[13px] font-bold">
              {t("about_influence_title")}
            </p>
            <blockquote className="text-sm md:text-base italic text-stone-700">
              {t("about_influence_quote")}
            </blockquote>
            <span className="text-xs text-stone-600 block">
              {t("about_influence_author")}
            </span>
          </div>
        </div>

        {/* Pillars / Specifications */}
        <div className="border border-stone-200 bg-white p-6 md:p-10 mb-16 rounded-xl ">
          <h2 className="text-xs text-stone-600 border-b border-stone-200 pb-3 mb-6 font-bold">
            {t("about_specs_title")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
            <div>
              <span className="text-stone-600 block text-xs ">
                {t("about_spec_cut_title")}
              </span>
              <p className="font-bold text-stone-900 mt-1">
                {t("about_spec_cut_name")}
              </p>
              <p className="text-stone-700 text-[13px] mt-1">
                {t("about_spec_cut_desc")}
              </p>
            </div>
            <div>
              <span className="text-stone-600 block text-xs ">
                {t("about_spec_mat_title")}
              </span>
              <p className="font-bold text-stone-900 mt-1">
                {t("about_spec_mat_name")}
              </p>
              <p className="text-stone-700 text-[13px] mt-1">
                {t("about_spec_mat_desc")}
              </p>
            </div>
            <div>
              <span className="text-stone-600 block text-xs ">
                {t("about_spec_hard_title")}
              </span>
              <p className="font-bold text-stone-900 mt-1">
                {t("about_spec_hard_name")}
              </p>
              <p className="text-stone-700 text-[13px] mt-1">
                {t("about_spec_hard_desc")}
              </p>
            </div>
          </div>
        </div>

        {/* Action button */}
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between border-t border-stone-200 pt-8">
          <span className="text-stone-500 text-xs ">
            {t("about_location")}
          </span>
          <Link
            to="/catalog"
            className="w-full sm:w-auto text-center bg-stone-900 text-white px-8 py-3 font-bold text-xs hover:bg-stone-300 transition-colors rounded-xl"
          >
            {t("about_btn")}
          </Link>
        </div>
      </div>
    </div>
  );
}
