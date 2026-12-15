#import <Metal/Metal.h>
#import <Foundation/Foundation.h>
#include "apartment.hpp"
#include "bake.hpp"
#ifdef JF_CURTAIN
#include "curtain/street.hpp"
#endif
#include <chrono>
using namespace jf;

static void check(id obj,NSError *error){
    if(obj==nil)throw std::runtime_error(error?error.localizedDescription.UTF8String:"Metal allocation failed");
}
static void waitFor(id<MTLCommandBuffer> cmd){
    [cmd commit];[cmd waitUntilCompleted];
    if(cmd.status==MTLCommandBufferStatusError)throw std::runtime_error(cmd.error.localizedDescription.UTF8String);
}
void bake(int samples,float density){
    if(samples<1||samples>4096||density<2||density>128)throw std::runtime_error("lighting [samples] [mm per texel]");
    auto t0=std::chrono::steady_clock::now();
    auto seconds=[&](){return std::chrono::duration<double>(std::chrono::steady_clock::now()-t0).count();};
    auto device=MTLCreateSystemDefaultDevice();check(device,nil);
    if(!device.supportsRaytracing)throw std::runtime_error("This machine cannot bake the light atlas");
    auto queue=[device newCommandQueue];check(queue,nil);
    NSError* err=nil;
    auto source=[NSString stringWithContentsOfFile:@"show/june-felix/bounce.metal" encoding:NSUTF8StringEncoding error:&err];check(source,err);
#ifdef JF_CURTAIN
    auto street=[NSString stringWithContentsOfFile:@"show/june-felix/curtain/day.metal"
                                          encoding:NSUTF8StringEncoding error:&err];check(street,err);
    source=[source stringByAppendingString:street];
#endif
    auto lib=[device newLibraryWithSource:source options:nil error:&err];check(lib,err);
    auto kernel=[&](NSString* name){
        NSError *e=nil;
        auto k=[device newComputePipelineStateWithFunction:[lib newFunctionWithName:name] error:&e];check(k,e);return k;
    };
    Mesh room;room.charted=true;
    Irradiance uv;
    auto develop=kernel(@"develop");
#ifdef JF_CURTAIN
    auto integrate=kernel(@"daylight");
    curtain::buildStreet(room);
    uv.layout(room,density,curtain::texel);
    string path=curtain::streetMap;
#else
    auto integrate=kernel(@"integrate");
    Apartment(room).fixed();
    uv.layout(room,density);
    string path=uv.path;
#endif
    unsigned width=uv.width,height=uv.height;
    size_t count=size_t(width)*height;
    fprintf(stderr,"%zu static vertices, %zu charts, %ux%u light map\n",room.v.size(),uv.tiles.size(),width,height);
    auto buffer=[&](size_t size){
        auto b=[device newBufferWithLength:size options:MTLResourceStorageModeShared];check(b,nil);return b;
    };
    auto surfels=buffer(count*sizeof(Irradiance::Point));
    uv.rasterize(room,static_cast<Irradiance::Point*>(surfels.contents));
    auto positions=buffer(room.v.size()*sizeof(Vertex));
    auto indices=buffer(room.tri.size()*sizeof(uint32_t));
    memcpy(positions.contents,room.v.data(),positions.length);
    memcpy(indices.contents,room.tri.data(),indices.length);
    auto mesh=[MTLAccelerationStructureTriangleGeometryDescriptor descriptor];
    mesh.vertexBuffer=positions;mesh.vertexStride=sizeof(Vertex);
    mesh.indexType=MTLIndexTypeUInt32;mesh.indexBuffer=indices;mesh.triangleCount=room.tri.size()/3;mesh.opaque=YES;
    auto desc=[MTLPrimitiveAccelerationStructureDescriptor descriptor];
    desc.geometryDescriptors=@[mesh];
    auto sizes=[device accelerationStructureSizesWithDescriptor:desc];
    auto scene=[device newAccelerationStructureWithSize:sizes.accelerationStructureSize];check(scene,nil);
    {
        auto cmd=[queue commandBuffer];
        auto build=[cmd accelerationStructureCommandEncoder];
        [build buildAccelerationStructure:scene descriptor:desc scratchBuffer:buffer(sizes.buildScratchBufferSize) scratchBufferOffset:0];
        [build endEncoding];waitFor(cmd);
    }
    auto sums=buffer(count*sizeof(Q)*2);
    unsigned block=std::clamp(unsigned(12000000/count),1u,16u);
    for(unsigned i=0;i<unsigned(samples);i+=block)@autoreleasepool{
        unsigned passes=std::min(unsigned(samples)-i,block);
        auto cmd=[queue commandBuffer];auto enc=[cmd computeCommandEncoder];
        [enc setComputePipelineState:integrate];
        [enc setBuffer:surfels offset:0 atIndex:0];
        [enc setBuffer:positions offset:0 atIndex:1];
        [enc setBuffer:indices offset:0 atIndex:2];
        [enc setAccelerationStructure:scene atBufferIndex:3];
        [enc setBuffer:sums offset:0 atIndex:4];
        unsigned batch[]={width,i,passes,5812433u*i+263};
        [enc setBytes:batch length:sizeof(batch) atIndex:5];
        [enc dispatchThreads:MTLSizeMake(width,height,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
        [enc endEncoding];waitFor(cmd);
        if(i==0||i+passes==unsigned(samples)||i%(block*16)==0)
            fprintf(stderr,"%u/%d samples   %.1fs\n",i+passes,samples,seconds());
    }
    auto lamp=buffer(count*8),sky=buffer(count*8);
    {
        auto cmd=[queue commandBuffer];auto enc=[cmd computeCommandEncoder];
        [enc setComputePipelineState:develop];
        [enc setBuffer:surfels offset:0 atIndex:0];[enc setBuffer:sums offset:0 atIndex:1];
        [enc setBuffer:lamp offset:0 atIndex:2];[enc setBuffer:sky offset:0 atIndex:3];
        unsigned size[4]={width,height,unsigned(samples),0};
        [enc setBytes:size length:sizeof(size) atIndex:4];
        [enc dispatchThreads:MTLSizeMake(width,height,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
        [enc endEncoding];waitFor(cmd);
    }
    string tmp=path+".tmp";
    std::ofstream out(tmp,std::ios::binary);
    Irradiance::Header head{uv.version,width,height,unsigned(uv.coord.size()),unsigned(samples),uv.signature};
    out.write(reinterpret_cast<char*>(&head),sizeof(head));
    out.write(reinterpret_cast<char*>(uv.coord.data()),uv.coord.size()*sizeof(P));
    out.write(static_cast<char*>(lamp.contents),lamp.length);
    out.write(static_cast<char*>(sky.contents),sky.length);
    // Append unclipped, linear RGBA reflections after the two diffuse
    // maps. The sky visibility channel remains separate.
#ifdef JF_CURTAIN
    {
        auto reflection=kernel(@"highStreet");
        auto spec=curtain::Motors::probes(std::clamp(unsigned(samples)/12,2u,20u));
        auto views=buffer(size_t(spec.w)*spec.h*spec.count*8);
        auto cmd=[queue commandBuffer];auto enc=[cmd computeCommandEncoder];
        [enc setComputePipelineState:reflection];
        [enc setBuffer:positions offset:0 atIndex:0];
        [enc setBuffer:indices offset:0 atIndex:1];
        [enc setAccelerationStructure:scene atBufferIndex:2];
        [enc setBuffer:views offset:0 atIndex:3];
        [enc setBytes:&spec length:sizeof(spec) atIndex:4];
        [enc setBytes:curtain::Motors::sites length:sizeof(curtain::Motors::sites) atIndex:5];
        [enc dispatchThreads:MTLSizeMake(spec.w,spec.h,spec.count) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
        [enc endEncoding];waitFor(cmd);
        out.write(reinterpret_cast<char*>(&spec),sizeof(spec));
        out.write(static_cast<char*>(views.contents),views.length);
    }
#endif
    out.close();
    if(!out||rename(tmp.c_str(),path.c_str()))throw std::runtime_error("Failed to write light cache");
    fprintf(stderr,"%s written in %.1fs\n",path.c_str(),seconds());
}
int main(int argc,const char** argv){
    @autoreleasepool{
        try{bake(argc>1?atoi(argv[1]):128,argc>2?atof(argv[2]):8);}
        catch(const std::exception& e){fprintf(stderr,"lighting: %s\n",e.what());return 1;}
    }
    return 0;
}
