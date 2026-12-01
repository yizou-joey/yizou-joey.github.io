import React, { type ReactNode } from "react";
import { ServiceList } from "@site/components/service/react";
import bio from "../../contents/bio.js";
import news from "../../contents/news.js";
import publications from "../../contents/publications.js";
import services from "../../contents/services.js";
import teaching from "../../contents/teaching.js";
import { Bio, NewsPanel, TeachingItem } from "../components/content";
import { Island } from "../components/island";
import { PublicationSection } from "../components/publications";

export const homeMetadata = {
  title: "Yi Zou",
  description: "Academic homepage of Yi Zou (Joey), a first-year PhD student at HKUST (Guangzhou) researching Human-Computer Interaction (HCI), adaptive user interfaces, and extended reality (XR).",
};

export function HomeHead() {
  return <>
    <meta name="author" content="Yi Zou (Joey)" />
    <meta name="keywords" content="Yi Zou, Joey Zou, Zou Yi, Yizou Joey, HKUST Guangzhou, academic homepage, HCI, human-computer interaction, XR, extended reality, adaptive user interfaces, context-aware systems, computational media and art" />
    <link rel="canonical" href="https://yizou-joey.github.io/" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: "https://yizou-joey.github.io/",
      mainEntity: {
        "@type": "Person",
        "@id": "https://yizou-joey.github.io/#person",
        name: "Yi Zou",
        alternateName: ["邹一", "Joey"],
        description: "PhD student at HKUST(GZ), researching human-computer interaction (HCI), mixed reality, and context-aware adaptive user interfaces.",
        sameAs: ["https://scholar.google.com/citations?user=RYMYBtcAAAAJ", "https://github.com/yizou-joey"],
        affiliation: {
          "@type": "CollegeOrUniversity",
          name: "The Hong Kong University of Science and Technology (Guangzhou)",
          alternateName: ["HKUST(GZ)", "HKUST (Guangzhou)"],
          url: "https://www.hkust-gz.edu.cn/",
        },
      },
    }) }} />
    <meta name="google-site-verification" content="mXlA4ZfyJgMSfTaaWP-c-G6PWju08kdNWCh7r_-6zgI" />
    <meta property="og:site_name" content="Yi Zou" />
    <meta property="og:url" content="https://yizou-joey.github.io/" />
    <meta property="og:title" content="Yi Zou" />
    <meta property="og:description" content="Research, publications, teaching, and updates from Yi Zou (Joey), a first-year PhD student at HKUST (Guangzhou) working on HCI, XR, and adaptive user interfaces." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="Yi Zou" />
    <meta name="twitter:description" content="Academic homepage of Yi Zou (Joey), a PhD student researching HCI, XR, and adaptive interfaces at HKUST(GZ)." />
  </>;
}

function ContactIcon({ children }: { children: ReactNode }) {
  return <svg className="contact-icon" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

export function HomePage() {
  const sortedNews = [...news].sort((a, b) => {
    const dateValue = (date: string) => Date.parse(date.length === 4 ? `${date}-01-01` : date.length === 7 ? `${date}-01` : date) || 0;
    return dateValue(b.date) - dateValue(a.date);
  });
  return <main className="page-content-stack">
    <section id="about" className="profile-intro page-gutter">
      <div className="profile-intro-layout section-rail-l2">
        <div className="profile-main">
          <div className="profile-name-row">
            <h1 className="type-title-hero text-ink">Yi Zou</h1>
            <span className="type-title-hero-sub text-muted">Joey</span>
            <span className="type-title-hero-sub text-muted">邹一</span>
          </div>
          <p className="profile-bio type-body-bio"><span id="bio-intro" data-content-rendered="static"><Bio paragraphs={bio} /></span></p>
        </div>
        <div className="profile-aside">
          <div className="profile-photo-frame"><picture>
            <source srcSet="files/generated/about-profile-400.avif" type="image/avif" />
            <img src="files/generated/about-profile-400.jpg" alt="Profile Picture" width="400" height="400" fetchPriority="high" decoding="async" className="profile-photo" />
          </picture></div>
          <div className="profile-contact-panel"><div className="profile-contact-list type-body-sm">
            <div className="contact-row profile-location">
              <ContactIcon><path d="M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" /><path d="M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0" /></ContactIcon>
              <p className="text-resource-muted">Guangzhou<span className="profile-location-country">, China</span></p>
            </div>
            <div className="profile-contact-links">
              <span className="profile-contact-link-item"><a href="mailto:yzou906@connect.hkust-gz.edu.cn" className="contact-link profile-contact-compact-link">
                <ContactIcon><path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10" /><path d="M3 7l9 6l9 -6" /></ContactIcon>
                <span className="contact-link-label">Email</span>
              </a></span>
              <span className="profile-contact-link-item"><a href="https://github.com/yizou-joey" rel="me" className="contact-link profile-contact-compact-link">
                <ContactIcon><path d="M9 19c-4.3 1.4 -4.3 -2.5 -6 -3m12 5v-3.5c0 -1 .1 -1.4 -.5 -2c2.8 -.3 5.5 -1.4 5.5 -6a4.6 4.6 0 0 0 -1.3 -3.2a4.2 4.2 0 0 0 -.1 -3.2s-1.1 -.3 -3.5 1.3a12.3 12.3 0 0 0 -6.2 0c-2.4 -1.6 -3.5 -1.3 -3.5 -1.3a4.2 4.2 0 0 0 -.1 3.2a4.6 4.6 0 0 0 -1.3 3.2c0 4.6 2.7 5.7 5.5 6c-.6 .6 -.6 1.2 -.5 2v3.5" /></ContactIcon>
                <span className="contact-link-label">GitHub</span>
              </a></span>
              <span className="profile-contact-link-item"><a href="https://scholar.google.com/citations?user=RYMYBtcAAAAJ" className="contact-link profile-contact-compact-link">
                <ContactIcon><path d="M22 9l-10 -4l-10 4l10 4l10 -4v6" /><path d="M6 10.6v5.4a6 3 0 0 0 12 0v-5.4" /></ContactIcon>
                <span className="contact-link-label">Scholar</span>
              </a></span>
            </div>
          </div></div>
          <Island name="news" props={{ items: sortedNews, instanceId: "news", rootId: "recent-news" }} as="section" id="recent-news" className="profile-news-panel" aria-labelledby="news-heading">
            <NewsPanel items={sortedNews} instanceId="news" />
          </Island>
        </div>
      </div>
    </section>
    <section id="selected-projects" className="page-section" aria-labelledby="selected-projects-heading">
      <div className="section-stack section-stack--center page-gutter">
        <div id="publications" className="section-rail-l1 section-heading-row"><h2 id="selected-projects-heading" className="type-title-section">Selected Projects</h2></div>
        <div className="section-rail-l2">
          <PublicationSection id="publications-list" items={publications} selectedOnly />
        </div>
      </div>
    </section>
    <section id="services" className="page-section page-gutter">
      <div className="section-rail-l1 section-stack section-stack--center">
        <div className="section-heading-row"><h2 className="type-title-section">Services</h2></div>
        <Island name="services" props={{ items: services, instanceId: "service-event" }} id="services-list" className="section-rail-l2" data-content-rendered="static"><ServiceList items={services} instanceId="service-event" /></Island>
      </div>
    </section>
    <section id="teaching" className="page-section page-gutter">
      <div className="section-rail-l1 section-stack section-stack--center">
        <div className="section-heading-row"><h2 className="type-title-section">Teaching</h2></div>
        <div id="teaching-list" data-content-rendered="static">{teaching.map((entry, index) => <TeachingItem key={index} entry={entry} />)}</div>
      </div>
    </section>
  </main>;
}

export default HomePage;
