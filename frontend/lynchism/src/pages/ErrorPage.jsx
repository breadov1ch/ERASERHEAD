import React from 'react';
import { Link } from 'react-router-dom';

export default function ErrorPage() {
  return (
    <div className='min-h-screen w-full flex flex-col justify-center items-center bg-stone-50 text-stone-900 p-6'>
      <div className='p-8 bg-white border border-stone-200 max-w-md w-full text-center space-y-4 rounded-xl '>
        <span className='text-xs text-stone-600 block'>
          404
        </span>
        <h1 className='text-3xl font-bold text-stone-900'>Page not found</h1>
        <p className='text-xs text-stone-600'>Запитувану сторінку не знайдено або переміщено в архів.</p>
        <Link 
          to="/"
          className='inline-block px-6 py-2.5 bg-stone-900 text-white text-xs font-bold hover:bg-stone-700 transition-colors rounded-xl'
        >
          НА ГОЛОВНУ
        </Link>
      </div>
    </div>
  );
}