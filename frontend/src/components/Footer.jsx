export default function Footer() {
  return (
    <footer className="border-t border-slate-100 mt-16">
      <div className="max-w-6xl mx-auto px-4 py-10 text-sm text-slate-500">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="font-medium text-slate-700">SkinMatrix</div>
            <div>Rutine personalizate • Recomandări • Jurnal de progres</div>
          </div>
          <div className="text-xs">
            Disclaimer: informațiile sunt orientative și nu înlocuiesc sfatul medical.
          </div>
        </div>
      </div>
    </footer>
  );
}
