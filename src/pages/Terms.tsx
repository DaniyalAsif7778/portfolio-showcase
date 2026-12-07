import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEO from '@/components/SEO';

const lastUpdated = 'December 2026';

const Terms = () => (
  <div className="min-h-screen bg-background">
    <SEO title="Terms and Conditions" description="Simple terms for using this portfolio website and its content." path="/terms" />
    <Navbar />
    <main id="main-content" className="route-main pt-8 pb-16" tabIndex={-1}>
      <section className="container mx-auto px-6 py-16 max-w-3xl">
        <header data-feedback-hide>
          <h1 className="text-4xl font-display font-bold mb-3">Terms and Conditions</h1>
          <p className="text-muted-foreground text-sm mb-10">Last updated: {lastUpdated}</p>
        </header>

        <div className="space-y-8 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">1. Using this site</h2>
            <p>
              This is my portfolio website. By using it, you agree to these terms. If you do not agree, please stop
              using the site.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">2. Site content</h2>
            <p>
              Unless stated otherwise, the project descriptions, images, code samples, and other content on this site
              belong to me. You may view the content and share links to this site. Please do not copy, republish, or
              claim the content as your own without my written permission.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">3. Use the site responsibly</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>Do not try to access admin pages or disrupt the site or its hosting.</li>
              <li>Do not use the contact form to send spam or unlawful or abusive messages.</li>
              <li>Do not attach files that contain malware.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">4. Availability</h2>
            <p>
              I do my best to keep the site available and its information accurate, but I cannot promise it will
              always be online, error-free, or up to date. I may change or remove content at any time.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">5. Responsibility</h2>
            <p>
              As far as the law allows, I am not responsible for loss or damage caused by using this site or relying
              on the information shown here.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">6. Contact</h2>
            <p>
              Questions about these terms? Email danyalasif.dev@gmail.com or use the contact page.
            </p>
          </div>
        </div>
      </section>
    </main>
    <Footer />
  </div>
);

export default Terms;
