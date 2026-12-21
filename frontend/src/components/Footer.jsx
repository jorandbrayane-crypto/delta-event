import React from 'react';
import { ShieldCheck, Mail, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import DeltaLogo from './DeltaLogo';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-20 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">

          {/* Col 1: Brand */}
          <div className="space-y-4 md:col-span-1">
            <DeltaLogo dark size="sm" />
            <p className="text-xs text-slate-400 leading-relaxed">
              Plateforme web d&apos;excursions, de randonnées guidées et de visites culturelles en plein air. Mise en relation directe entre passionnés et guides certifiés.
            </p>
          </div>

          {/* Col 2: Navigation */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Découvrir</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/excursions" className="hover:text-brand-400 transition">Toutes les excursions</Link></li>
              <li><Link to="/excursions?type=randonnee" className="hover:text-brand-400 transition">Randonnées &amp; Treks</Link></li>
              <li><Link to="/excursions?type=visite" className="hover:text-brand-400 transition">Visites Culturelles &amp; Patrimoine</Link></li>
              <li><Link to="/excursions?type=picnic" className="hover:text-brand-400 transition">Pique-niques champêtres</Link></li>
              <li><Link to="/a-propos" className="hover:text-brand-400 transition">À propos de nous</Link></li>
              <li><Link to="/contact" className="hover:text-brand-400 transition">Contactez-nous</Link></li>
            </ul>
          </div>

          {/* Col 3: Informations légales */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Informations légales</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/conditions-utilisation" className="hover:text-brand-400 transition">
                  Conditions d&apos;utilisation
                </Link>
              </li>
              <li>
                <Link to="/politique-confidentialite" className="hover:text-brand-400 transition">
                  Politique de confidentialité
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Contact */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Contact</h4>
            <p className="text-xs text-slate-400 mb-3">
              Une question sur une sortie ou un partenariat organisateur ?{' '}
              <Link to="/contact" className="text-brand-400 hover:underline font-semibold">
                Écrivez-nous ici
              </Link>.
            </p>
            <div className="text-xs text-slate-400 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-brand-400" />
                <span>Plateforme vérifiée &amp; sécurisée</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-brand-400" />
                <a href="mailto:delta0events@gmail.com" className="hover:text-brand-400 transition">
                  delta0events@gmail.com
                </a>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-brand-400" />
                <span>Libreville - GABON</span>
              </div>
            </div>
          </div>

        </div>

        <div className="mt-12 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© 2026 Delta-Events — Tous droits réservés.</p>
          <div className="flex items-center gap-4">
            <Link to="/conditions-utilisation" className="hover:text-brand-400 transition">
              Conditions d&apos;utilisation
            </Link>
            <span>·</span>
            <Link to="/politique-confidentialite" className="hover:text-brand-400 transition">
              Politique de confidentialité
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
