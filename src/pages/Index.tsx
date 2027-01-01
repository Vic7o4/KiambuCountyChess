import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Calendar, ArrowRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import heroImage from "@/assets/hero-chess.jpg";
import MatePuzzle from "@/components/MatePuzzle";
import gallery2 from "@/assets/gallery-2.jpg";

interface DbEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  image: string;
  description: string;
  entry_fee: number;
  status: string;
}

const paths = [
  { piece: "♙", title: "New to chess", text: "Curious or just starting? Ask us where to learn and play near you.", to: "/contact", cta: "Talk to us" },
  { piece: "♘", title: "Players", text: "See what is coming up and register for your next tournament.", to: "/events", cta: "Browse events" },
  { piece: "♖", title: "Schools and clubs", text: "Enter your whole team at once: type the names or upload an Excel sheet.", to: "/events", cta: "Register a team" },
];

const photos = Object.values(
  import.meta.glob<string>("@/assets/gallery/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}", { eager: true, import: "default" }),
).slice(0, 4);

const Index = () => {
  const [upcomingEvents, setUpcomingEvents] = useState<DbEvent[]>([]);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    supabase
      .from("events")
      .select("*")
      .gte("date", today)
      .order("date", { ascending: true })
      .limit(3)
      .then(({ data }) => {
        if (data) setUpcomingEvents(data as DbEvent[]);
      });
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-foreground">
        <img src={heroImage} alt="" className="hero-zoom absolute inset-0 w-full h-full object-cover opacity-70 contrast-125 saturate-150" />
        <div className="absolute inset-0 bg-gradient-to-r from-foreground via-foreground/80 to-foreground/30" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-foreground to-transparent" />
        <div className="relative container-main px-4 sm:px-6 lg:px-8 min-h-[100svh] pt-28 pb-16 grid lg:grid-cols-2 gap-12 items-center">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
            <p className="text-gold font-semibold mb-4">Chess Kenya · Kiambu Branch</p>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-primary-foreground leading-[1.02] mb-6 drop-shadow-lg">
              Kiambu’s next champion starts with <em className="text-gold">one move.</em>
            </h1>
            <p className="text-primary-foreground/90 text-xl leading-relaxed max-w-lg mb-8">
              Kiambu County Chess Association runs tournaments and school programmes for players of every level.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/events" className="btn-gold">Register for an event</Link>
              <Link to="/about" className="rounded-md px-6 py-3 font-semibold text-primary-foreground border border-primary-foreground/40 hover:bg-primary-foreground/10">About us</Link>
            </div>
          </motion.div>
          <MatePuzzle />
        </div>
      </section>

      {/* Next event: the fastest route to registering */}
      {upcomingEvents[0] && (() => {
        const ev = upcomingEvents[0];
        const days = Math.ceil((new Date(`${ev.date}T00:00:00`).getTime() - Date.now()) / 86400000);
        return (
          <section className="bg-gold text-foreground">
            <div className="container-main px-4 py-5 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
              <div>
                <p className="font-bold">{days > 1 ? `Next event in ${days} days` : days === 1 ? "Next event is tomorrow" : "Happening today"}</p>
                <p className="font-display text-2xl font-extrabold">{ev.title}</p>
                <p className="text-sm">{ev.venue} · {ev.date} · KSh {Number(ev.entry_fee).toLocaleString()} per player</p>
              </div>
              <Link to={`/events?register=${ev.id}`} className="rounded-md bg-foreground text-primary-foreground px-8 py-4 font-bold shadow-lg hover:scale-105 transition-transform">
                Register now →
              </Link>
            </div>
          </section>
        );
      })()}

      {/* Ways in */}
      <section className="section-padding">
        <div className="container-main">
          <h2 className="font-display text-3xl lg:text-4xl font-bold text-foreground mb-8">Find your square</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {paths.map((p) => (
              <Link key={p.title} to={p.to} className="group bg-card border border-border rounded-xl p-6 transition-all hover:-translate-y-1 hover:shadow-xl hover:border-gold">
                <span className="block text-5xl text-secondary mb-4" aria-hidden>{p.piece + "\uFE0E"}</span>
                <h3 className="font-display text-xl font-bold mb-2">{p.title}</h3>
                <p className="text-muted-foreground mb-4">{p.text}</p>
                <span className="font-semibold text-primary group-hover:underline">{p.cta} →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* About section */}
      <section className="section-padding">
        <div className="container-main">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="text-secondary font-bold text-sm uppercase tracking-wider">About</span>
              <h2 className="font-display text-3xl font-bold text-foreground mb-4 mt-1">
                Welcome to KCCA
              </h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                The Kiambu County Chess Association (KCCA) is dedicated to promoting chess
                as a tool for intellectual development. We organize tournaments, run school
                programs, and nurture talent from grassroots to professional level.
              </p>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Our mission is to ensure every child and adult in Kiambu County has access
                to quality chess training and competitive opportunities.
              </p>
              <Link to="/about">
                <Button className="btn-primary">
                  Read More <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <img
                src={gallery2}
                alt="Young chess players"
                className="rounded-xl shadow-xl w-full"
                loading="lazy"
                width={800}
                height={600}
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Upcoming Events preview */}
      {upcomingEvents.length > 0 && (
        <section className="bg-muted section-padding">
          <div className="container-main">
            <div className="text-center mb-10">
              <span className="text-secondary font-bold text-sm uppercase tracking-wider">Upcoming</span>
              <h2 className="font-display text-3xl font-bold text-foreground mt-1">Events</h2>
              <p className="text-muted-foreground mt-2">Check out what's coming up</p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcomingEvents.map((ev) => (
                <motion.div
                  key={ev.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="bg-card rounded-lg border border-border overflow-hidden shadow-sm hover:shadow-lg transition-shadow"
                >
                  {ev.image && (
                    <img src={ev.image} alt={ev.title} className="w-full h-44 object-cover" loading="lazy" />
                  )}
                  <div className="p-5">
                    <h3 className="font-display text-lg font-bold text-foreground mb-2 line-clamp-2">{ev.title}</h3>
                    <div className="space-y-1.5 text-sm text-muted-foreground mb-3">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-secondary shrink-0" />
                        <span>{new Date(ev.date).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}, {ev.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-secondary shrink-0" />
                        <span>{ev.venue}</span>
                      </div>
                    </div>
                    <Link to="/events" className="text-secondary text-sm font-bold hover:underline">
                      Register →
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
            <div className="text-center mt-8">
              <Link to="/events">
                <Button variant="outline" className="border-secondary text-secondary hover:bg-secondary hover:text-secondary-foreground font-bold">
                  View All Events
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}

      {photos.length > 0 && (
        <section className="section-padding">
          <div className="container-main">
            <div className="flex items-end justify-between mb-6">
              <h2 className="font-display text-3xl font-bold">Over the board</h2>
              <Link to="/gallery" className="font-semibold text-primary hover:underline">See the gallery →</Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {photos.map((src) => (
                <img key={src} src={src} alt="Kiambu County Chess event" loading="lazy" className="aspect-square w-full object-cover rounded-xl" />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="bg-primary section-padding">
        <div className="container-main text-center">
          <h2 className="font-display text-3xl font-bold text-primary-foreground mb-4">
            Ready to Make Your Move?
          </h2>
          <p className="text-primary-foreground/70 max-w-md mx-auto mb-8">
            Join the chess enthusiasts in Kiambu County. Whether you're a beginner or a grandmaster, there's a place for you.
          </p>
          <Link to="/contact">
            <Button className="btn-gold text-base px-10 py-3">
              Get in Touch
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Index;
