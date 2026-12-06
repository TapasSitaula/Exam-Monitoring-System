import { Link } from 'react-router-dom';
import { ReactComponent as LogoDark } from '../../../../assets/images/logos/dark-logo.svg';
import { styled } from '@mui/material';

const LinkStyled = styled(Link)(() => ({
  height: '40px',
  width: '40px',
  overflow: 'hidden',
  display: 'block',
  flexShrink: 0,
}));

const Logo = () => {
  return (
    <LinkStyled to="/">
      <LogoDark width={40} height={40} />
    </LinkStyled>
  );
};

export default Logo;
