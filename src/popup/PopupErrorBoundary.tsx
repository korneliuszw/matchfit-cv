import type { ReactNode } from 'react'
import { Component } from 'react'

interface PopupErrorBoundaryProps {
  children: ReactNode
}

interface PopupErrorBoundaryState {
  hasError: boolean
}

export class PopupErrorBoundary extends Component<PopupErrorBoundaryProps, PopupErrorBoundaryState> {
  constructor(props: PopupErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): PopupErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[MatchFitCV Popup] Error:', error, errorInfo)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="w-80 p-4">
          <h2 className="text-sm font-bold text-red-600">Error</h2>
          <p className="mt-1 text-xs text-gray-600">
            Something went wrong. Please try again.
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 text-xs text-blue-600 hover:text-blue-700"
          >
            Reload
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
