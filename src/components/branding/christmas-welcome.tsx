"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

type ChristmasWelcomeProps = {
  locale: "en" | "sw";
};

const DISMISS_KEY = "chuobasket:christmas-welcome:2026:dismissed";

function getTanzaniaDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Dar_es_Salaam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function ChristmasWelcome({ locale }: ChristmasWelcomeProps) {
  const [visible, setVisible] = useState(false);
  const isSwahili = locale === "sw";

  useEffect(() => {
    const today = getTanzaniaDate();
    const isCampaignActive = today >= "2026-12-17" && today <= "2026-12-26";

    if (!isCampaignActive) return;

    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // The greeting remains dismissible for this visit if storage is unavailable.
    }

    setVisible(true);
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Do not block the marketplace when browser storage is unavailable.
    }
  }

  if (!visible) return null;

  return (
    <section
      aria-label={isSwahili ? "Salamu za Krismasi kutoka ChuoBasket" : "ChuoBasket Christmas greeting"}
      className="relative isolate mb-6 overflow-hidden rounded-[26px] border border-emerald-950/10 bg-[#05291b] shadow-[0_20px_55px_-28px_rgba(2,30,19,0.65)] sm:mb-8"
    >
      <div className="absolute inset-0 -z-10">
        <Image
          alt=""
          aria-hidden="true"
          className="object-cover object-[43%_center] md:object-center"
          fill
          priority
          sizes="(max-width: 768px) 100vw, 1152px"
          src="/chuo-christmas-cinematic-2026.webp"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#031b12] via-[#031b12]/85 to-[#031b12]/10 md:bg-gradient-to-r md:from-[#031b12]/0 md:via-[#031b12]/20 md:to-[#031b12]/95" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_24%,rgba(244,193,91,0.18),transparent_28%)]" />
      </div>

      <button
        aria-label={isSwahili ? "Funga salamu za Krismasi" : "Close Christmas greeting"}
        className="absolute right-3 top-3 z-20 inline-flex size-9 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:bg-black/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
        onClick={dismiss}
        type="button"
      >
        <X className="size-4" />
      </button>

      <div className="relative flex min-h-[390px] items-end px-5 pb-6 pt-40 sm:px-7 md:min-h-[300px] md:items-center md:px-9 md:py-9">
        <div className="w-full md:ml-auto md:max-w-[57%]">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-100/25 bg-black/25 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.2em] text-amber-100 shadow-sm backdrop-blur-md sm:text-[10px]">
            <span className="size-1.5 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.95)]" />
            {isSwahili ? "Salamu za sikukuu kutoka ChuoBasket" : "Season's greetings from ChuoBasket"}
          </div>

          <h2 className="mt-3 font-serif text-[2.65rem] font-bold leading-[0.98] tracking-tight text-[#ffe5a4] drop-shadow-[0_3px_18px_rgba(0,0,0,0.55)] sm:text-5xl lg:text-[3.65rem]">
            {isSwahili ? "Krismasi Njema!" : "Merry Christmas!"}
          </h2>

          <p className="mt-3 max-w-xl text-sm font-semibold leading-6 text-white sm:text-base">
            {isSwahili
              ? "Kutoka ChuoBasket kwa upendo. ❤️"
              : "A little joy, a little love — from all of us at ChuoBasket. ❤️"}
          </p>

          <p className="mt-1.5 max-w-xl text-xs leading-5 text-emerald-50/90 sm:text-sm sm:leading-6">
            {isSwahili
              ? "Tunawatakia furaha, amani na upendo. Asanteni kwa kuwa sehemu ya familia ya ChuoBasket. Tuendelee kuunganishana, kushirikiana na kukua pamoja."
              : "May your season be filled with joy, peace and kindness. Thank you for being part of the ChuoBasket family. Here's to more meaningful connections and brighter moments together."}
          </p>

          <a
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-amber-100/50 bg-gradient-to-b from-[#ffe6a3] to-[#e6b957] px-5 py-2.5 text-xs font-black text-[#193321] shadow-[0_8px_26px_rgba(0,0,0,0.28)] transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-100 sm:text-sm"
            href="#chuo-basket-products"
            onClick={dismiss}
          >
            {isSwahili ? "Gundua ChuoBasket" : "Explore ChuoBasket"}
            <span aria-hidden="true">→</span>
          </a>

          <p className="mt-3 text-[9px] font-semibold tracking-wide text-white/65">
            {isSwahili ? "Pamoja tunakua. Pamoja tunaunganishwa." : "Your campus. Your community. Your marketplace."}
          </p>
        </div>
      </div>
    </section>
  );
}
