import { FontSite, getServerSideProps } from './index';

export default function CollectionPage(props) {
  return <FontSite {...props} view="collection" />;
}

export { getServerSideProps };
