import { Component } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error("UI error:", error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <Box sx={{ p: 4, maxWidth: 720, mx: "auto" }}>
          <Typography variant="h5" fontWeight={800} sx={{ mb: 1 }}>
            Bir şeyler ters gitti
          </Typography>
          <Typography sx={{ color: "text.secondary", mb: 2 }}>
            {String(this.state.error?.message || this.state.error)}
          </Typography>
          <Button variant="contained" onClick={this.reset}>
            Tekrar dene
          </Button>
        </Box>
      );
    }
    return this.props.children;
  }
}
