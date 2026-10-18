import { Link } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PACKAGE_F_PLAYABLE_FRANCHISES } from '../src/product/productCareerConfig';
import { useProduct } from '../src/product/ProductProvider';
import { Button, Card, Row, colors } from '../src/ui';

export default function Home() {
  const product = useProduct();
  const { view, setup } = product;
  const writable = setup.phase === 'ready';
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.bg }}
      edges={['bottom', 'left', 'right']}
    >
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Card title="Synthetic career">
          {!product.ready ? (
            <Text style={{ color: colors.dim }}>Opening storage...</Text>
          ) : setup.phase === 'franchise_required' ? (
            <Text style={{ color: colors.dim }}>
              No career yet. Choose a franchise to begin.
            </Text>
          ) : setup.phase === 'repair' ? (
            <Row label="Setup repair" value={setup.reason} tone="bad" />
          ) : (
            <>
              <Row
                label="Status"
                value={view?.status ?? '-'}
                tone={writable ? 'good' : 'bad'}
              />
              <Row label="Sim date" value={view?.simDate ?? '-'} />
              <Row label="Revision" value={String(view?.revision ?? '-')} />
              <Row
                label="Saved revision"
                value={String(view?.savedRevision ?? '-')}
              />
            </>
          )}
          {product.error !== null && (
            <Row label="Error" value={product.error.message} tone="bad" />
          )}
        </Card>
        {setup.phase === 'franchise_required' &&
          PACKAGE_F_PLAYABLE_FRANCHISES.map((franchise) => (
            <Button
              key={franchise.organizationId}
              label={`Start career as ${franchise.displayName}`}
              disabled={product.busy}
              onPress={() => void product.create(franchise)}
            />
          ))}
        {setup.phase === 'career_required' && (
          <Button
            label="Create career"
            disabled={product.busy}
            onPress={() => void product.create()}
          />
        )}
        {writable && (
          <>
            <Button
              label="Advance 1 day"
              disabled={product.busy}
              onPress={() => void product.advance(1)}
            />
            <Button
              label="Advance 7 days"
              disabled={product.busy}
              onPress={() => void product.advance(7)}
            />
          </>
        )}
        <Button
          label="Reload from storage"
          disabled={product.busy || !product.ready}
          onPress={() => void product.reload()}
        />
        <Link href="/diagnostics" asChild>
          <Button label="Diagnostics" onPress={() => undefined} />
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}
