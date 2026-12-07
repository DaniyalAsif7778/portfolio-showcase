import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEO from '@/components/SEO';

const lastUpdated = 'December 2026';

const Privacy = () => (
  <div className="min-h-screen bg-background">
    <SEO title="Privacy Policy" description="A clear explanation of information sent through the contact form and website analytics." path="/privacy" />
    <Navbar />
    <main id="main-content" className="route-main pt-8 pb-16" tabIndex={-1}>
      <section className="container mx-auto px-6 py-16 max-w-3xl">
        <header data-feedback-hide>
          <h1 className="text-4xl font-display font-bold mb-3">Privacy Policy</h1>
          <p className="text-muted-foreground text-sm mb-10">Last updated: {lastUpdated}</p>
        </header>

        <div className="space-y-8 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">1. About this site</h2>
            <p>
              This is my portfolio website. This page explains what happens when you send a message or allow
              analytics. If you have questions, email danyalasif.dev@gmail.com.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">2. Information you share</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong className="text-foreground">Contact form:</strong> if you send a message, your name and
                email are sent through an email delivery service. Hiring inquiries also include the role and
                company; collaboration inquiries include GitHub and LinkedIn links. Your message is included so I
                can respond. Please do not include sensitive information you do not want to share.
              </li>
              <li>
                <strong className="text-foreground">Portfolio content:</strong> project details, skills, and images
                on this site are published for anyone to view.
              </li>
              <li>
                <strong className="text-foreground">Analytics:</strong> if you allow it, the site
                records general activity such as pages and projects viewed, links selected, and whether a contact or
                feedback form was completed. It does not include your name, email, or message in
                these activity reports.
              </li>
              <li>
                <strong className="text-foreground">Analytics providers:</strong> Google Analytics is managed
                through Google Tag Manager, Microsoft Clarity may record site interactions, and Vercel Analytics
                provides aggregate site usage reports. These services can receive technical information such as
                browser, device, approximate location, and referring page as described by their own privacy
                information. Analytics tags load only after you choose “Allow.”
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">3. Analytics choice and storage</h2>
            <p>
              Your choice is saved in this browser’s local storage so the site can remember it on later visits.
              Choose “Keep off” or use “Privacy settings” in the footer to withdraw permission. When analytics are
              off, the site does not load these analytics providers. You can also clear the saved choice in
              your browser settings. Provider retention and processing are controlled by each provider.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">4. Your choices</h2>
            <p>
              You can use the site without allowing analytics. Choose “Keep off” to decline, or change your choice
              later using “Privacy settings” in the footer. If you have sent me a message and want it removed, email
              me at danyalasif.dev@gmail.com.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">5. Other websites</h2>
            <p>
              Links to other websites, such as GitHub and LinkedIn, are covered by those websites’ own privacy
              policies.
            </p>
          </div>
        </div>
      </section>
    </main>
    <Footer />
  </div>
);

export default Privacy;
