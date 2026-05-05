import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Search, FileCheck, Layers, BadgeCheck, Zap, Lock, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import ButtonShineHoverDemo from "@/components/ui/shine-hover";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground overflow-hidden font-sans">

      {/* 1. Stunning Hero Section */}
      <section className="relative w-full min-h-[100dvh] py-32 md:py-0 px-6 overflow-hidden flex flex-col items-center justify-center text-center">
        {/* Abstract Background Elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-pending/20 blur-[120px] rounded-full pointer-events-none" />

        {/* Grid Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

        <div className="animate-fade-up flex flex-col items-center z-10 max-w-5xl">
          <div className="inline-flex items-center rounded-full border border-border bg-background/50 backdrop-blur-md px-4 py-1.5 text-sm font-medium mb-8 shadow-sm">
            <span className="flex h-2 w-2 rounded-full bg-success mr-2 animate-pulse" />
            Certisure works natively with the Blockchain
          </div>

          <h1 className="text-5xl md:text-7xl lg:text-8xl font-extrabold tracking-tighter leading-[1.1] mb-8 text-balance bg-clip-text text-transparent bg-gradient-to-br from-foreground to-foreground/70">
            Trust, cryptographically <br className="hidden md:block" />
            <span className="text-primary italic pr-2">guaranteed.</span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mb-12 text-balance leading-relaxed">
            The modern standard for issuing, managing, and verifying credentials. Empower your institution with tamper-proof certificates that anyone can verify instantly.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            <ButtonShineHoverDemo size="xl" asChild className="group rounded-full px-8 transition-all duration-300">
              <Link to="/signup">
                Start Issuing Now
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </ButtonShineHoverDemo>
            <Button size="xl" variant="outline" asChild className="rounded-full px-8 bg-background/50 backdrop-blur-sm">
              <Link to="/verify">
                <Search className="mr-2 h-5 w-5" />
                Verify a Certificate
              </Link>
            </Button>
            <Button size="xl" variant="outline" asChild className="rounded-full px-8 bg-background/50 backdrop-blur-sm">
              <Link to="/postings">
                <Globe className="mr-2 h-5 w-5" />
                Job Postings
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 2. Features/How It Works with Tabs */}
      <section className="py-24 px-6 relative">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-border/30 to-transparent" />
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">A seamless ecosystem.</h2>
            <p className="text-lg text-muted-foreground text-balance max-w-2xl mx-auto">
              Certisure is designed for everyone. From universities minting thousands of records to end-users proving their skills.
            </p>
          </div>

          <Tabs defaultValue="issuers" className="w-full">
            <div className="flex justify-center mb-12">
              <TabsList className="grid w-full max-w-[600px] grid-cols-3 p-1 bg-background/80 backdrop-blur-md border rounded-full h-14">
                <TabsTrigger value="issuers" className="rounded-full text-base font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all">For Issuers</TabsTrigger>
                <TabsTrigger value="organizations" className="rounded-full text-base font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all">For Organizations</TabsTrigger>
                <TabsTrigger value="verifiers" className="rounded-full text-base font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all">For Verifiers</TabsTrigger>
              </TabsList>
            </div>

            <div className="mx-auto max-w-4xl">
              <TabsContent value="issuers" className="animate-fade-in mt-0">
                <Card className="border-none shadow-2xl bg-gradient-to-br from-background to-secondary/20 overflow-hidden">
                  <div className="grid md:grid-cols-2 gap-8 p-8 md:p-12 items-center">
                    <div>
                      <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
                        <Zap className="h-6 w-6 text-primary" />
                      </div>
                      <h3 className="text-2xl font-bold mb-4">Mint in seconds.</h3>
                      <p className="text-muted-foreground leading-relaxed mb-6">
                        Design custom certificate templates, map your data, and instantly deploy them as immutable digital assets to the blockchain. No smart contract experience required.
                      </p>
                      <ul className="space-y-3">
                        {['Bulk issuance via CSV', 'Custom visual templates', 'Instant revocation'].map(text => (
                          <li key={text} className="flex items-center text-sm font-medium">
                            <ShieldCheck className="mr-2 h-4 w-4 text-primary" /> {text}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="relative aspect-square rounded-2xl bg-card border shadow-sm flex items-center justify-center p-8 overflow-hidden group">
                      <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      <div className="w-full space-y-4">
                        <div className="h-8 w-1/3 rounded-lg bg-primary/20" />
                        <div className="h-4 w-full rounded bg-muted" />
                        <div className="h-4 w-5/6 rounded bg-muted" />
                        <Button className="w-full mt-4">Issue Certificate</Button>
                      </div>
                    </div>
                  </div>
                </Card>
              </TabsContent>

              <TabsContent value="organizations" className="animate-fade-in mt-0">
                <Card className="border-none shadow-2xl bg-gradient-to-br from-background to-secondary/20 overflow-hidden">
                  <div className="grid md:grid-cols-2 gap-8 p-8 md:p-12 items-center">
                    <div className="order-2 md:order-1 relative aspect-square rounded-2xl bg-card border shadow-sm flex flex-col items-center justify-center p-8 group">
                      <div className="absolute inset-0 bg-gradient-to-tl from-pending/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      <div className="w-16 h-16 rounded-2xl bg-pending/20 flex items-center justify-center mb-6">
                        <FileCheck className="h-8 w-8 text-pending animate-pulse" />
                      </div>
                      <div className="text-xl font-bold text-pending">Document Requested</div>
                      <p className="text-sm text-muted-foreground mt-2 mb-4 text-center">Awaiting secure upload</p>
                      <Button variant="outline" className="rounded-full shadow-sm">Review Submission</Button>
                    </div>
                    <div className="order-1 md:order-2">
                      <div className="h-12 w-12 rounded-2xl bg-pending/10 flex items-center justify-center mb-6">
                        <Layers className="h-6 w-6 text-pending" />
                      </div>
                      <h3 className="text-2xl font-bold mb-4">Streamline collection.</h3>
                      <p className="text-muted-foreground leading-relaxed mb-6">
                        Create organizations to securely request, collect, and review encrypted credentials from anyone. Perfect for HR onboarding, admissions, or compliance checks.
                      </p>
                      <ul className="space-y-3">
                        {['Secure document request links', 'Collaborative team reviews', 'End-to-end encryption'].map(text => (
                          <li key={text} className="flex items-center text-sm font-medium">
                            <ShieldCheck className="mr-2 h-4 w-4 text-pending" /> {text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Card>
              </TabsContent>

              <TabsContent value="verifiers" className="animate-fade-in mt-0">
                <Card className="border-none shadow-2xl bg-gradient-to-br from-background to-secondary/20 overflow-hidden">
                  <div className="grid md:grid-cols-2 gap-8 p-8 md:p-12 items-center">
                    <div>
                      <div className="h-12 w-12 rounded-2xl bg-success/10 flex items-center justify-center mb-6">
                        <Lock className="h-6 w-6 text-success" />
                      </div>
                      <h3 className="text-2xl font-bold mb-4">Verify with certainty.</h3>
                      <p className="text-muted-foreground leading-relaxed mb-6">
                        Employers can mathematically verify the exact origin, timestamp, and authenticity of any credential without contacting the issuing institution.
                      </p>
                      <ul className="space-y-3">
                        {['Zero-knowledge verification', 'Eliminates degree fraud', 'Instant validation'].map(text => (
                          <li key={text} className="flex items-center text-sm font-medium">
                            <ShieldCheck className="mr-2 h-4 w-4 text-success" /> {text}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="relative aspect-square rounded-2xl bg-card border shadow-sm flex flex-col items-center justify-center p-8 group">
                      <div className="absolute inset-0 bg-gradient-to-tr from-success/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mb-6">
                        <ShieldCheck className="h-8 w-8 text-success" />
                      </div>
                      <div className="text-xl font-bold text-success">Valid Signature Found</div>
                      <p className="text-sm text-muted-foreground mt-2">Verified mathematically on-chain</p>
                    </div>
                  </div>
                </Card>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </section>



      {/* 4. FAQ Section */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-border/30 to-transparent" />
        {/* Soft background transition from previous section */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-secondary/5 to-transparent pointer-events-none" />
        
        <div className="max-w-3xl mx-auto relative z-10">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">Frequently asked questions</h2>
            <p className="text-lg text-muted-foreground">Everything you need to know about the product and billing.</p>
          </div>

          <Accordion type="single" collapsible className="w-full bg-background/50 backdrop-blur-sm rounded-2xl border p-2 shadow-sm">
            {[
              { q: "What blockchain does Certisure utilize?", a: "Certisure leverages high-performance, low-cost layer 2 networks to ensure that minting and verifying certificates is both lightning fast and environmentally friendly." },
              { q: "Do earners need a crypto wallet?", a: "No! We abstract away all the blockchain complexity. Earners simply receive a secure link to view and share their certificate, just like a standard web app." },
              { q: "Can certificates be revoked?", a: "Yes. Issuing institutions retain the cryptographic authority to digitally revoke a certificate if an error was made or if the credential expires." },
              { q: "How is this better than a PDF?", a: "PDFs are easily edited or forged using basic software. Certisure uses asymmetric cryptography to bind the document to the issuer's immutable identity, making forgery mathematically impossible." }
            ].map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`} className="border-b last:border-0 px-4">
                <AccordionTrigger className="text-left text-lg font-medium py-6 hover:no-underline hover:text-primary transition-colors">{faq.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-base leading-relaxed pb-6">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* 5. Final Global CTA */}
      <section className="py-32 px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,theme(colors.primary.DEFAULT/0.12)_0,transparent_70%)] pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-4xl md:text-6xl font-extrabold tracking-tighter mb-6">Ready to institutionalize trust?</h2>
          <p className="text-xl text-muted-foreground mb-12 max-w-2xl mx-auto">
            Join leading universities, enterprises, and bootcamps who issue undeniable proof of achievement. Experience the future of credentials today.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <ButtonShineHoverDemo size="xl" asChild className="rounded-full px-10">
              <Link to="/signup">Start Issuing for Free</Link>
            </ButtonShineHoverDemo>
          </div>
        </div>
      </section>

      {/* 6. Simple Footer (Since there's no layout header/footer) */}
      <footer className="py-12 px-6 bg-background relative z-10">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center font-bold text-xl tracking-tight">
            <ShieldCheck className="h-6 w-6 text-primary mr-2" /> Certisure
          </div>
          <p className="text-sm text-muted-foreground text-center md:text-left">
            © {new Date().getFullYear()} Certisure Inc. All rights reserved.
          </p>
          <div className="flex gap-6 text-sm font-medium">
            <Link to="/privacy" className="text-muted-foreground hover:text-foreground transition-colors">Privacy</Link>
            <Link to="/terms" className="text-muted-foreground hover:text-foreground transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
