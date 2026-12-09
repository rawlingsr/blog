import type { Metadata } from "next";
import Image from "next/image";
import Markdown from "react-markdown";
import { CoverLetter, Resume, ResumeHeader } from "yaml-to-resume/react";
import { fontAwesomeContactIcon } from "@/components/contact";
import { getResume } from "@/utils/career-data";
import { getCoverLetter } from "@/utils/cover-letter";

export async function generateMetadata(): Promise<Metadata> {
  const { name, target_position } = await getResume();

  return {
    // Also the default filename when printing to PDF, so never append an empty position.
    title: target_position ? `${name} - ${target_position}` : name,
  };
}

export default async function ResumePage() {
  const [resume, coverLetter] = await Promise.all([getResume(), getCoverLetter()]);

  const logo = <Image src="/icon.png" alt="RR Icon" width="64" height="64" className="icon" />;

  // The letter and the resume each get their own header, so they can look different later.
  // For now the letter's matches the resume's, except the name isn't a link.
  const letterHeader = (
    <div className="container">
      <ResumeHeader
        name={resume.name}
        target_position={resume.target_position}
        contact_info={resume.contact_info}
        logo={logo}
        homeHref={null}
        renderIcon={fontAwesomeContactIcon(1)}
      />
    </div>
  );

  // Link the name to the live site, not "/": this page is printed to PDF from a local dev server,
  // where a relative link becomes http://localhost:3000/ in the PDF.
  const resumeHeader = (
    <div className="container">
      <ResumeHeader
        name={resume.name}
        target_position={resume.target_position}
        contact_info={resume.contact_info}
        logo={logo}
        homeHref="https://ryan-rawlings.com/"
        renderIcon={fontAwesomeContactIcon(1)}
      />
    </div>
  );

  return (
    <>
      {coverLetter && (
        <CoverLetter header={letterHeader}>
          <div className="container content">
            <Markdown>{coverLetter}</Markdown>
          </div>
        </CoverLetter>
      )}
      {resumeHeader}
      <main>
        <div className="container content">
          <Resume
            resume={resume}
            sections={["intro", "skills", "experience", "education", "certifications"]}
            introHeadingClassName="intro-heading"
            separator=", "
          />
        </div>
      </main>
    </>
  );
}
