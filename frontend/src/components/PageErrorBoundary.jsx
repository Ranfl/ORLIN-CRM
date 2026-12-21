import React from 'react';
import {Button,card} from './CoreUI.jsx';

// Scope the fallback to one authenticated module, preserving the sidebar
// and the existing session. Never auto-resubmit a failed mutation.
export default class PageErrorBoundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(!this.state.failed)return this.props.children;
    return <section role="alert" className={card+' space-y-3'}>
      <h2 className="text-lg font-bold">Halaman gagal dimuat</h2>
      <p className="text-sm text-on-surface-variant">Coba buka kembali halaman. Jika sedang menyimpan perubahan, periksa data terbaru sebelum mengulangi operasi.</p>
      <div className="flex flex-wrap gap-2">
        <Button icon="refresh" primary onClick={()=>this.setState({failed:false})}>Coba lagi</Button>
        <Button icon="dashboard" onClick={this.props.onDashboard}>Kembali ke Dashboard</Button>
      </div>
      <p className="text-xs text-on-surface-variant">Jika masih gagal, muat ulang browser dan login kembali.</p>
    </section>;
  }
}
