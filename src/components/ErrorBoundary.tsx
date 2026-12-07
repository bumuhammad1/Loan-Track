import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { arMessages, enMessages, getInitialLanguage } from '../locales';

interface State {
  hasError: boolean;
  message: string;
  isQuota: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isQuota: false };
  }

  static getDerivedStateFromError(error: Error): State {
    const lang = getInitialLanguage();
    const m = lang === 'en' ? enMessages.errorBoundary : arMessages.errorBoundary;
    const msg = error?.message || m.unexpected;
    const isQuota = msg.toLowerCase().includes('quota exceeded');
    return {
      hasError: true,
      message: msg,
      isQuota,
    };
  }

  render() {
    if (this.state.hasError) {
      const lang = getInitialLanguage();
      const messages = lang === 'en' ? enMessages : arMessages;
      const m = messages.errorBoundary;
      return (
        <div
          dir={messages.dir}
          className="min-h-screen bg-background text-foreground flex items-center justify-center p-6"
        >
          <Card className="max-w-md w-full text-center">
            <CardHeader className="items-center pb-2">
              <div className="w-11 h-11 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center mb-2">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <CardTitle>{this.state.isQuota ? m.quotaTitle : m.genericTitle}</CardTitle>
              <CardDescription className="leading-relaxed">
                {this.state.isQuota ? m.quotaDesc : m.genericDesc}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button type="button" onClick={() => window.location.reload()} className="w-full">
                <RotateCcw className="w-4 h-4" />
                <span>{m.reloadBtn}</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
